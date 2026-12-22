import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import ManufacturingProductRecord from '../models/ManufacturingProductRecord.js';
import Product from '../models/Product.js';
import Employee from '../models/Employee.js';
import Warehouse from '../models/Warehouse.js';
import StockItem from '../models/StockItem.js';
import { increaseStock, reverseManufacturedStock, getReversibleQuantity } from '../services/stockService.js';
import { createAuditLog } from '../utils/auditLogger.js';

const normalizeDateKey = (rawDate) => {
    if (rawDate && /^\d{4}-\d{2}-\d{2}$/.test(String(rawDate).trim())) {
        return String(rawDate).trim();
    }
    const parsed = rawDate ? new Date(rawDate) : new Date();
    if (Number.isNaN(parsed.getTime())) {
        const now = new Date();
        return now.toISOString().split('T')[0];
    }
    const yr = parsed.getFullYear();
    const mo = String(parsed.getMonth() + 1).padStart(2, '0');
    const dy = String(parsed.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${dy}`;
};

const round2 = (n) => +Number(n).toFixed(2);

/**
 * Warehouse that receives a product's manufactured quantity: where its standard (non-batch) stock
 * already is, preferring the default warehouse, otherwise the default warehouse itself.
 */
const findStockWarehouseId = async (productId) => {
    const warehouses = await Warehouse.find({ isActive: { $ne: false } })
        .sort({ isDefault: -1, createdAt: 1 })
        .select('_id')
        .lean();
    if (warehouses.length === 0) return null;

    const stockItems = await StockItem.find({ productId, batchNumber: null }).select('warehouseId').lean();
    const stockedIn = new Set(stockItems.map((s) => String(s.warehouseId)));
    return (warehouses.find((w) => stockedIn.has(String(w._id))) || warehouses[0])._id;
};

const stockSource = (record) => ({
    type: 'manufacturing_record',
    id: record._id,
    number: `MFG-${record.dateKey}`,
});

/** Move stock by the change in a record's manufactured quantity. */
const applyStockChange = async ({ record, product, warehouseId, delta, userId }) => {
    if (delta > 0) {
        const current = await StockItem.findOne({ productId: product._id, warehouseId, batchNumber: null })
            .select('costPerUnit')
            .lean();
        await increaseStock({
            productId: product._id,
            warehouseId,
            quantity: delta,
            // Keep the existing unit cost, so that manufacturing does not dilute the average cost
            costPerUnit:
                current?.costPerUnit || product.costs?.averageCost || product.costs?.standardCost || 0,
            movementType: 'production_output',
            sourceDocument: stockSource(record),
            reason: `Manufactured on ${record.dateKey}`,
            userId,
        });
    } else if (delta < 0) {
        await reverseManufacturedStock({
            productId: product._id,
            warehouseId,
            quantity: -delta,
            sourceDocument: stockSource(record),
            reason: `Manufacturing quantity corrected for ${record.dateKey}`,
            userId,
        });
    }
};

/**
 * GET /api/manufacturing-products?date=YYYY-MM-DD&search=...
 * Returns the active Product Master products merged with recorded data for the selected date.
 */
export const getManufacturingProducts = asyncHandler(async (req, res) => {
    const dateKey = normalizeDateKey(req.query.date);
    const search = (req.query.search || '').trim().toLowerCase();

    // 1. Fetch all saved records for this exact date
    const savedRecords = await ManufacturingProductRecord.find({ dateKey })
        .populate('updatedBy', 'firstName lastName')
        .sort({ updatedAt: -1 })
        .lean();

    const recordByCode = new Map();
    const recordByProductId = new Map();
    savedRecords.forEach((rec) => {
        if (rec.itemCode) recordByCode.set(rec.itemCode.toUpperCase(), rec);
        if (rec.productId) recordByProductId.set(String(rec.productId), rec);
    });

    // 2. The list is the active products in Product Master (services have no stock)
    const catalogProducts = await Product.find({
        status: 'active',
        productType: { $ne: 'service' },
    })
        .populate('categoryId', 'name code')
        .lean();

    const mergedRows = [];
    const seenCodes = new Set();

    for (const prod of catalogProducts) {
        const code = (prod.productCode || prod.sku || '').toUpperCase();
        if (!code || seenCodes.has(code)) continue;
        seenCodes.add(code);

        const rec =
            recordByProductId.get(String(prod._id)) ||
            recordByCode.get(code) ||
            null;
        // A record saved under an older code still belongs to this row
        if (rec?.itemCode) seenCodes.add(rec.itemCode.toUpperCase());

        mergedRows.push({
            productId: prod._id,
            recordId: rec?._id || null,
            itemCode: code,
            itemName: prod.name || rec?.itemName || code,
            unitOfMeasure: prod.unitOfMeasure || 'pc',
            categoryName: prod.categoryId?.name || '',
            canBeManufactured: Boolean(prod.canBeManufactured),
            manufacturingQty: rec ? rec.manufacturingQty : '',
            manufacturingPerson: rec ? rec.manufacturingPerson : '',
            employeeId: rec?.employeeId || null,
            specialNote: rec ? rec.specialNote || '' : '',
            isSavedForDate: Boolean(rec),
            updatedAt: rec?.updatedAt || null,
        });
    }

    // Keep this date's saved history visible even if its product has since left Product Master
    for (const rec of savedRecords) {
        const code = (rec.itemCode || '').toUpperCase();
        if (!code || seenCodes.has(code)) continue;
        seenCodes.add(code);
        mergedRows.push({
            productId: rec.productId || null,
            recordId: rec._id,
            itemCode: code,
            itemName: rec.itemName,
            unitOfMeasure: 'pc',
            categoryName: '',
            canBeManufactured: true,
            manufacturingQty: rec.manufacturingQty,
            manufacturingPerson: rec.manufacturingPerson,
            employeeId: rec.employeeId || null,
            specialNote: rec.specialNote || '',
            isSavedForDate: true,
            updatedAt: rec.updatedAt || null,
        });
    }

    // Sort: items saved for the selected date first, then explicit manufacturing items, then alphabetical by itemCode
    mergedRows.sort((a, b) => {
        if (a.isSavedForDate !== b.isSavedForDate) return a.isSavedForDate ? -1 : 1;
        if (a.canBeManufactured !== b.canBeManufactured) return a.canBeManufactured ? -1 : 1;
        return a.itemCode.localeCompare(b.itemCode);
    });

    const filtered = search
        ? mergedRows.filter(
              (r) =>
                  r.itemCode.toLowerCase().includes(search) ||
                  r.itemName.toLowerCase().includes(search) ||
                  (r.manufacturingPerson || '').toLowerCase().includes(search) ||
                  (r.specialNote || '').toLowerCase().includes(search)
          )
        : mergedRows;

    res.json({
        success: true,
        date: dateKey,
        total: filtered.length,
        savedCount: savedRecords.length,
        data: filtered,
    });
});

/**
 * POST /api/manufacturing-products/save
 * Bulk save/submit checked manufacturing product rows for the selected date,
 * and move each product's stock by the change in its manufactured quantity.
 */
export const saveManufacturingProducts = asyncHandler(async (req, res) => {
    const { date, items } = req.body;

    if (!date) {
        res.status(400);
        throw new Error('Manufacturing date is required');
    }

    const dateKey = normalizeDateKey(date);
    const dateObj = new Date(`${dateKey}T00:00:00.000Z`);

    if (!Array.isArray(items) || items.length === 0) {
        res.status(400);
        throw new Error('Please select at least one item to save');
    }

    // Validate all checked items strictly before writing
    const validatedItems = [];
    for (let i = 0; i < items.length; i++) {
        const row = items[i];
        const code = String(row.itemCode || '').trim().toUpperCase();
        const name = String(row.itemName || '').trim();
        const qty = Number(row.manufacturingQty);
        const person = String(row.manufacturingPerson || '').trim();
        const note = String(row.specialNote || '').trim();

        if (!code || !name) {
            res.status(400);
            throw new Error(`Row ${i + 1}: Item Code and Item Name are required`);
        }
        if (row.manufacturingQty === '' || row.manufacturingQty === null || row.manufacturingQty === undefined || Number.isNaN(qty)) {
            res.status(400);
            throw new Error(`${code} (${name}): Manufacturing Qty is required`);
        }
        if (qty <= 0) {
            res.status(400);
            throw new Error(`${code} (${name}): Manufacturing Qty must be greater than 0`);
        }
        if (Math.abs(qty - round2(qty)) > 1e-9) {
            res.status(400);
            throw new Error(`${code} (${name}): Manufacturing Qty can have at most 2 decimal places`);
        }
        if (!person) {
            res.status(400);
            throw new Error(`${code} (${name}): Manufacturing Person is required`);
        }

        const product = await Product.findOne({
            status: 'active',
            productType: { $ne: 'service' },
            ...(row.productId && mongoose.Types.ObjectId.isValid(row.productId)
                ? { _id: row.productId }
                : { productCode: code }),
        }).lean();
        if (!product) {
            res.status(400);
            throw new Error(`${code} (${name}): this product is not active in Product Master`);
        }

        const existing = await ManufacturingProductRecord.findOne({
            dateKey,
            $or: [{ productId: product._id }, { productId: null, itemCode: code }],
        }).lean();
        const stockedQty = existing?.stockedQty || 0;
        const warehouseId =
            (stockedQty > 0 && existing.stockWarehouseId) || (await findStockWarehouseId(product._id));
        if (!warehouseId) {
            res.status(400);
            throw new Error('Add an active warehouse before saving manufacturing quantities');
        }
        if (qty < stockedQty) {
            const stockItem = await StockItem.findOne({ productId: product._id, warehouseId, batchNumber: null }).lean();
            const available = getReversibleQuantity(stockItem);
            const needed = round2(stockedQty - qty);
            if (available < needed) {
                res.status(400);
                throw new Error(
                    `${code} (${name}): cannot reduce by ${needed}, only ${available} left in stock`
                );
            }
        }

        let resolvedEmployeeId = null;
        if (row.employeeId && mongoose.Types.ObjectId.isValid(row.employeeId)) {
            resolvedEmployeeId = row.employeeId;
        } else {
            const matchedEmp = await Employee.findOne({
                $or: [
                    { fullName: { $regex: `^${person.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
                    { displayName: { $regex: `^${person.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
                ],
            })
                .select('_id')
                .lean();
            if (matchedEmp) resolvedEmployeeId = matchedEmp._id;
        }

        validatedItems.push({
            dateKey,
            date: dateObj,
            product,
            existingId: existing?._id || null,
            warehouseId,
            itemCode: existing?.itemCode || (product.productCode || code).toUpperCase(),
            itemName: product.name || name,
            manufacturingQty: qty,
            manufacturingPerson: person,
            employeeId: resolvedEmployeeId,
            specialNote: note,
        });
    }

    const savedDocs = [];
    for (const entry of validatedItems) {
        const filter = entry.existingId
            ? { _id: entry.existingId }
            : { dateKey: entry.dateKey, itemCode: entry.itemCode };

        // Swap in the new quantity and get the old one in a single step, so that
        // two saves at the same moment cannot add the same quantity to stock twice.
        const previous = await ManufacturingProductRecord.findOneAndUpdate(
            filter,
            {
                $set: {
                    date: entry.date,
                    productId: entry.product._id,
                    itemName: entry.itemName,
                    manufacturingQty: entry.manufacturingQty,
                    stockedQty: entry.manufacturingQty,
                    stockWarehouseId: entry.warehouseId,
                    manufacturingPerson: entry.manufacturingPerson,
                    employeeId: entry.employeeId,
                    specialNote: entry.specialNote,
                    updatedBy: req.user?._id,
                },
                $setOnInsert: {
                    createdBy: req.user?._id,
                },
            },
            { new: false, upsert: true, runValidators: true }
        ).lean();
        const doc = await ManufacturingProductRecord.findOne(filter);

        try {
            await applyStockChange({
                record: doc,
                product: entry.product,
                warehouseId: entry.warehouseId,
                delta: round2(entry.manufacturingQty - (previous?.stockedQty || 0)),
                userId: req.user?._id,
            });
        } catch (err) {
            // Stock was not updated, so put the record back as it was
            if (previous) await ManufacturingProductRecord.collection.replaceOne({ _id: previous._id }, previous);
            else await ManufacturingProductRecord.deleteOne({ _id: doc._id });
            res.status(400);
            throw new Error(`${entry.itemCode} (${entry.itemName}): stock not updated. ${err.message}`);
        }
        savedDocs.push(doc);

        await Product.findByIdAndUpdate(entry.product._id, {
            $set: { canBeManufactured: true },
            $addToSet: { tags: 'manufacturing_list' },
        }).catch(() => {});
    }

    createAuditLog({
        action: 'update',
        module: 'manufacturing_products',
        documentCode: dateKey,
        description: `Saved ${savedDocs.length} manufacturing product record(s) for ${dateKey}`,
        req,
    });

    res.status(200).json({
        success: true,
        date: dateKey,
        savedCount: savedDocs.length,
        data: savedDocs,
    });
});

/**
 * DELETE /api/manufacturing-products/:id
 * Remove a saved manufacturing record for a specific date and take its quantity back out of stock.
 */
export const deleteManufacturingRecord = asyncHandler(async (req, res) => {
    const record = await ManufacturingProductRecord.findByIdAndDelete(req.params.id).lean();
    if (!record) {
        res.status(404);
        throw new Error('Manufacturing record not found');
    }
    if (record.stockedQty > 0) {
        try {
            await reverseManufacturedStock({
                productId: record.productId,
                warehouseId: record.stockWarehouseId,
                quantity: record.stockedQty,
                sourceDocument: stockSource(record),
                reason: `Manufacturing record for ${record.dateKey} removed`,
                userId: req.user?._id,
            });
        } catch (err) {
            await ManufacturingProductRecord.collection.insertOne(record);
            res.status(400);
            throw new Error(`${record.itemCode} (${record.itemName}): record not removed. ${err.message}`);
        }
    }
    res.json({ success: true, message: 'Manufacturing record removed' });
});
