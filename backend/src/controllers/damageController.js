import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import DamageRecord from '../models/DamageRecord.js';
import Product from '../models/Product.js';
import RepairOrder from '../models/RepairOrder.js';
import { assertStockAvailable, decreaseStock, increaseStock } from '../services/stockService.js';
import { escapeRegex } from '../utils/regex.js';

const damageStockMove = (damage, userId) => ({
    productId: damage.productId,
    warehouseId: damage.warehouseId,
    quantity: damage.quantity,
    movementType: 'damage',
    sourceDocument: { type: 'damage_record', id: damage._id, number: damage.damageNumber },
    userId,
});

const takeDamagedStock = async (damage, userId) => {
    const { movement } = await decreaseStock({
        ...damageStockMove(damage, userId),
        reason: damage.description || 'Damage recorded',
    });
    damage.stockMovementId = movement._id;
};

const giveBackDamagedStock = (damage, reason, userId) => increaseStock({ ...damageStockMove(damage, userId), reason });

/**
 * POST /api/damages
 * Manually record damage (warehouse, transit, etc.)
 * If adjustStock=true, will also decrement physical stock
 */
export const createDamage = asyncHandler(async (req, res) => {
    const {
        productId, quantity, warehouseId, source, description,
        disposition, costPerUnit, adjustStock,
    } = req.body;

    const product = await Product.findById(productId);
    if (!product) { res.status(404); throw new Error('Product not found'); }

    if (!(Number(quantity) > 0)) { res.status(400); throw new Error('Quantity must be greater than 0'); }
    // Checked first, so a damage record is not left behind when there is not enough stock
    if (adjustStock) {
        await assertStockAvailable([{ productId: product._id, warehouseId, quantity, name: product.name }]);
    }

    const damage = new DamageRecord({
        productId: product._id,
        productCode: product.productCode,
        productName: product.name,
        quantity,
        unitOfMeasure: product.unitOfMeasure,
        costPerUnit: costPerUnit ?? (product.costs?.averageCost || product.costs?.lastPurchaseCost || 0),
        warehouseId,
        source: source || 'warehouse_damage',
        description,
        disposition: disposition || 'pending',
        reportedBy: req.user._id,
    });
    await damage.save();

    if (adjustStock) {
        await takeDamagedStock(damage, req.user._id);
        damage.stockAdjusted = true;
        await damage.save();
    }

    // If disposition is 'repair', auto-create a RepairOrder
    if (disposition === 'repair' || disposition === 'send_to_repair') {
        const repair = new RepairOrder({
            productId: product._id,
            productCode: product.productCode,
            productName: product.name,
            quantity: quantity || 1,
            sourceType: 'damage_record',
            damageRecordId: damage._id,
            issueDescription: description || `Damaged item from ${damage.damageNumber} (${source || 'warehouse damage'})`,
            createdBy: req.user._id,
        });
        await repair.save();
        damage.repairOrderId = repair._id;
        await damage.save();
    }

    res.status(201).json({ success: true, data: damage });
});

export const getDamages = asyncHandler(async (req, res) => {
    const {
        search, productId, warehouseId, source, disposition,
        startDate, endDate,
        page = 1, limit = 20,
    } = req.query;

    const filter = {};
    if (search) {
        filter.$or = [
            { damageNumber: { $regex: escapeRegex(search), $options: 'i' } },
            { productName: { $regex: escapeRegex(search), $options: 'i' } },
            { productCode: { $regex: escapeRegex(search), $options: 'i' } },
        ];
    }
    if (productId) filter.productId = productId;
    if (warehouseId) filter.warehouseId = warehouseId;
    if (source) filter.source = source;
    if (disposition) filter.disposition = disposition;
    if (startDate || endDate) {
        filter.createdAt = {};
        if (startDate) filter.createdAt.$gte = new Date(startDate);
        if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            filter.createdAt.$lte = end;
        }
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [damages, total] = await Promise.all([
        DamageRecord.find(filter)
            .populate('productId', 'name productCode')
            .populate('warehouseId', 'name warehouseCode')
            .populate('reportedBy', 'firstName lastName')
            .sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
        DamageRecord.countDocuments(filter),
    ]);

    res.json({
        success: true, count: damages.length, total,
        page: Number(page), totalPages: Math.ceil(total / Number(limit)),
        data: damages,
    });
});

export const getDamageById = asyncHandler(async (req, res) => {
    const d = await DamageRecord.findById(req.params.id)
        .populate('productId', 'name productCode')
        .populate('warehouseId', 'name warehouseCode')
        .populate('reportedBy', 'firstName lastName')
        .populate('approvedBy', 'firstName lastName');
    if (!d) { res.status(404); throw new Error('Damage record not found'); }
    res.json({ success: true, data: d });
});

/**
 * PUT /api/damages/:id
 * If the damage already took stock out, the stock is corrected to the new product / warehouse / quantity
 */
export const updateDamage = asyncHandler(async (req, res) => {
    const damage = await DamageRecord.findById(req.params.id);
    if (!damage) { res.status(404); throw new Error('Damage record not found'); }
    if (damage.writtenOff) { res.status(400); throw new Error('A written off damage cannot be edited'); }

    const { productId, quantity, warehouseId, source, description, disposition, costPerUnit } = req.body;
    if (quantity !== undefined && !(Number(quantity) > 0)) {
        res.status(400); throw new Error('Quantity must be greater than 0');
    }

    const previous = damage.toObject();
    if (productId && String(productId) !== String(damage.productId)) {
        const product = await Product.findById(productId);
        if (!product) { res.status(404); throw new Error('Product not found'); }
        damage.productId = product._id;
        damage.productCode = product.productCode;
        damage.productName = product.name;
        damage.unitOfMeasure = product.unitOfMeasure;
    }
    if (quantity !== undefined) damage.quantity = Number(quantity);
    if (warehouseId) damage.warehouseId = warehouseId;
    if (source) damage.source = source;
    if (description !== undefined) damage.description = description;
    if (disposition) damage.disposition = disposition;
    if (costPerUnit !== undefined) damage.costPerUnit = Number(costPerUnit) || 0;

    const stockChanged = ['productId', 'warehouseId', 'quantity']
        .some((key) => String(previous[key]) !== String(damage[key]));
    if (damage.stockAdjusted && stockChanged) {
        await giveBackDamagedStock(previous, `Damage ${damage.damageNumber} edited`, req.user._id);
        try {
            await takeDamagedStock(damage, req.user._id);
        } catch (err) {
            await takeDamagedStock(previous, req.user._id);
            throw err;
        }
    }
    await damage.save();

    res.json({ success: true, data: damage });
});

/**
 * DELETE /api/damages/:id (soft) - puts the stock back if the damage took it out
 */
export const deleteDamage = asyncHandler(async (req, res) => {
    const damage = await DamageRecord.findById(req.params.id);
    if (!damage) { res.status(404); throw new Error('Damage record not found'); }
    if (damage.writtenOff) { res.status(400); throw new Error('A written off damage cannot be deleted'); }

    if (damage.stockAdjusted) {
        await giveBackDamagedStock(damage, `Damage ${damage.damageNumber} deleted`, req.user._id);
        damage.stockAdjusted = false;
    }
    damage.deletedAt = new Date();
    await damage.save();

    res.json({ success: true, message: 'Damage record deleted' });
});

/**
 * PATCH /api/damages/:id/write-off
 */
export const writeOffDamage = asyncHandler(async (req, res) => {
    const damage = await DamageRecord.findById(req.params.id);
    if (!damage) { res.status(404); throw new Error('Damage record not found'); }

    damage.writtenOff = true;
    damage.writtenOffAt = new Date();
    damage.writeOffValue = damage.totalValue;
    damage.approvedBy = req.user._id;
    damage.approvedAt = new Date();
    await damage.save();

    res.json({ success: true, data: damage });
});

export const getDamageSummary = asyncHandler(async (req, res) => {
    const result = await DamageRecord.aggregate([
        { $match: { deletedAt: null } },
        {
            $group: {
                _id: '$source',
                count: { $sum: 1 },
                totalValue: { $sum: '$totalValue' },
            },
        },
    ]);

    const totalCount = result.reduce((s, r) => s + r.count, 0);
    const totalValue = result.reduce((s, r) => s + r.totalValue, 0);

    res.json({ success: true, data: { bySource: result, totalCount, totalValue } });
});