import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import ManufacturingProductRecord from '../models/ManufacturingProductRecord.js';
import Product from '../models/Product.js';
import Employee from '../models/Employee.js';
import Category from '../models/Category.js';
import { getNextSequence } from '../models/Counter.js';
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

/**
 * GET /api/manufacturing-products?date=YYYY-MM-DD&search=...
 * Returns all manufacturing-eligible items merged with recorded data for the selected date.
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

    // 2. Fetch catalog products relevant for manufacturing
    // Check if explicit manufacturing list items exist; also include active finished/semi-finished/manufactured products
    const catalogProducts = await Product.find({
        deletedAt: null,
        status: { $ne: 'discontinued' },
        productType: { $ne: 'service' },
    })
        .populate('categoryId', 'name code')
        .sort({ canBeManufactured: -1, createdAt: -1 })
        .lean();

    const mergedRows = [];
    const seenCodes = new Set();

    // First include catalog products (prioritizing items flagged for manufacturing or recorded on this date)
    const explicitMfgProducts = catalogProducts.filter(
        (p) =>
            p.canBeManufactured === true ||
            p.type === 'manufactured' ||
            (Array.isArray(p.tags) && p.tags.includes('manufacturing_list')) ||
            recordByProductId.has(String(p._id)) ||
            (p.productCode && recordByCode.has(p.productCode.toUpperCase()))
    );

    // If explicit manufacturing products exist, show them + active finished goods; otherwise show all active products
    const baseProductPool =
        explicitMfgProducts.length > 0
            ? [
                  ...explicitMfgProducts,
                  ...catalogProducts.filter(
                      (p) =>
                          p.status === 'active' &&
                          !explicitMfgProducts.some((m) => String(m._id) === String(p._id))
                  ),
              ]
            : catalogProducts;

    for (const prod of baseProductPool) {
        const code = (prod.productCode || prod.sku || '').toUpperCase();
        if (!code || seenCodes.has(code)) continue;
        seenCodes.add(code);

        const rec =
            recordByProductId.get(String(prod._id)) ||
            recordByCode.get(code) ||
            null;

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

    // Also include any standalone saved records on this date whose product was deleted or custom-coded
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
 * POST /api/manufacturing-products/items
 * Add a new item (or promote an existing product) to the Manufacturing Products list.
 */
export const addManufacturingItem = asyncHandler(async (req, res) => {
    const {
        existingProductId,
        itemCode,
        itemName,
        unitOfMeasure = 'pc',
        basePrice = 0,
        categoryId,
    } = req.body;

    // Option A: Link/promote an existing product
    if (existingProductId && mongoose.Types.ObjectId.isValid(existingProductId)) {
        const existing = await Product.findById(existingProductId);
        if (!existing) {
            res.status(404);
            throw new Error('Selected product not found');
        }
        existing.canBeManufactured = true;
        if (existing.status === 'inactive') existing.status = 'active';
        const tags = new Set(Array.isArray(existing.tags) ? existing.tags : []);
        tags.add('manufacturing_list');
        existing.tags = Array.from(tags);
        existing.updatedBy = req.user?._id;
        await existing.save();

        return res.status(200).json({
            success: true,
            data: {
                productId: existing._id,
                itemCode: existing.productCode,
                itemName: existing.name,
                unitOfMeasure: existing.unitOfMeasure || 'pc',
                canBeManufactured: true,
            },
        });
    }

    // Option B: Create a brand new Manufacturing Item
    const cleanName = String(itemName || '').trim();
    if (!cleanName) {
        res.status(400);
        throw new Error('Item Name is required');
    }

    let finalCode = String(itemCode || '').trim().toUpperCase();
    if (finalCode) {
        const duplicate = await Product.findOne({ productCode: finalCode }).setOptions({ includeDeleted: true });
        if (duplicate) {
            // If soft-deleted or inactive, reactivate & enable manufacturing
            if (duplicate.deletedAt) duplicate.deletedAt = null;
            duplicate.canBeManufactured = true;
            duplicate.status = 'active';
            duplicate.name = cleanName || duplicate.name;
            const tags = new Set(Array.isArray(duplicate.tags) ? duplicate.tags : []);
            tags.add('manufacturing_list');
            duplicate.tags = Array.from(tags);
            await duplicate.save();
            return res.status(200).json({
                success: true,
                data: {
                    productId: duplicate._id,
                    itemCode: duplicate.productCode,
                    itemName: duplicate.name,
                    unitOfMeasure: duplicate.unitOfMeasure || unitOfMeasure,
                    canBeManufactured: true,
                },
            });
        }
    } else {
        const seq = await getNextSequence('manufacturing_item');
        finalCode = `MFG-${String(seq).padStart(4, '0')}`;
        while (await Product.findOne({ productCode: finalCode }).setOptions({ includeDeleted: true })) {
            const nextSeq = await getNextSequence('manufacturing_item');
            finalCode = `MFG-${String(nextSeq).padStart(4, '0')}`;
        }
    }

    let resolvedCategoryId = categoryId && mongoose.Types.ObjectId.isValid(categoryId) ? categoryId : undefined;
    if (!resolvedCategoryId) {
        const defaultCat = await Category.findOne({ isActive: { $ne: false } }).sort({ displayOrder: 1 });
        if (defaultCat) resolvedCategoryId = defaultCat._id;
    }

    const newProduct = await Product.create({
        productCode: finalCode,
        sku: finalCode,
        name: cleanName,
        productType: 'finished_good',
        type: 'manufactured',
        canBeManufactured: true,
        canBeSold: true,
        canBePurchased: true,
        unitOfMeasure: unitOfMeasure || 'pc',
        basePrice: Math.max(0, Number(basePrice) || 0),
        categoryId: resolvedCategoryId,
        status: 'active',
        tags: ['manufacturing_list'],
        createdBy: req.user?._id,
    });

    createAuditLog({
        action: 'create',
        module: 'manufacturing_products',
        documentId: newProduct._id,
        documentCode: newProduct.productCode,
        description: `Added manufacturing product item: ${newProduct.name} (${newProduct.productCode})`,
        req,
    });

    res.status(201).json({
        success: true,
        data: {
            productId: newProduct._id,
            itemCode: newProduct.productCode,
            itemName: newProduct.name,
            unitOfMeasure: newProduct.unitOfMeasure || 'pc',
            canBeManufactured: true,
        },
    });
});

/**
 * POST /api/manufacturing-products/save
 * Bulk save/submit checked manufacturing product rows for the selected date.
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
        if (!person) {
            res.status(400);
            throw new Error(`${code} (${name}): Manufacturing Person is required`);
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
            productId:
                row.productId && mongoose.Types.ObjectId.isValid(row.productId)
                    ? row.productId
                    : null,
            itemCode: code,
            itemName: name,
            manufacturingQty: qty,
            manufacturingPerson: person,
            employeeId: resolvedEmployeeId,
            specialNote: note,
        });
    }

    const savedDocs = [];
    for (const entry of validatedItems) {
        const doc = await ManufacturingProductRecord.findOneAndUpdate(
            { dateKey: entry.dateKey, itemCode: entry.itemCode },
            {
                $set: {
                    date: entry.date,
                    productId: entry.productId,
                    itemName: entry.itemName,
                    manufacturingQty: entry.manufacturingQty,
                    manufacturingPerson: entry.manufacturingPerson,
                    employeeId: entry.employeeId,
                    specialNote: entry.specialNote,
                    updatedBy: req.user?._id,
                },
                $setOnInsert: {
                    createdBy: req.user?._id,
                },
            },
            { new: true, upsert: true, runValidators: true }
        );
        savedDocs.push(doc);

        if (entry.productId) {
            await Product.findByIdAndUpdate(entry.productId, {
                $set: { canBeManufactured: true },
                $addToSet: { tags: 'manufacturing_list' },
            }).catch(() => {});
        }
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
 * Remove a saved manufacturing record for a specific date.
 */
export const deleteManufacturingRecord = asyncHandler(async (req, res) => {
    const record = await ManufacturingProductRecord.findById(req.params.id);
    if (!record) {
        res.status(404);
        throw new Error('Manufacturing record not found');
    }
    await record.deleteOne();
    res.json({ success: true, message: 'Manufacturing record removed' });
});
