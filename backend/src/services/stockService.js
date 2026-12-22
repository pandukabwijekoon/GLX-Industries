import mongoose from 'mongoose';
import StockItem from '../models/StockItem.js';
import StockMovement from '../models/StockMovement.js';
import StockReservation from '../models/StockReservation.js';
import Product from '../models/Product.js';
import Warehouse from '../models/Warehouse.js';
import { getIO } from './socketService.js';

/** Shown to the user as a normal message (HTTP 400), not as a server failure */
const stockError = (message) => Object.assign(new Error(message), { statusCode: 400 });

export const checkAndAlertLowStock = async (productId) => {
    try {
        const product = await Product.findById(productId);
        if (product && (product.productType === 'finished_good' || product.productType === 'trading')) {
            // Aggregate total quantities across all warehouses
            const stockItems = await StockItem.find({ productId });
            const totalQty = stockItems.reduce((sum, item) => sum + (item.quantities?.onHand || 0), 0);
            
            if (totalQty < 10) {
                const io = getIO();
                io.emit('low_stock_alert', {
                    productId: product._id,
                    productCode: product.productCode,
                    productName: product.name,
                    quantity: totalQty,
                    message: `LOW STOCK: ${product.name} is strictly below 10 units! Current stock: ${totalQty}`
                });
            }
        }
    } catch (err) {
        console.warn('[LowStock Socket] Error:', err.message);
    }
};

/**
 * Increase stock (purchases, opening stock, adjustments in, transfers in, returns).
 * Uses weighted-average costing.
 *
 * @param {Object} params
 * @param {ObjectId|String} params.productId
 * @param {ObjectId|String} params.warehouseId
 * @param {Number} params.quantity
 * @param {Number} [params.costPerUnit] - leave out when goods come back into stock: the current average cost is kept
 * @param {String} params.movementType
 * @param {String} [params.batchNumber]
 * @param {Object} [params.sourceDocument] - { type, id, number }
 * @param {String} [params.reason]
 * @param {String} [params.notes]
 * @param {ObjectId} params.userId
 */
export const increaseStock = async ({
    productId, warehouseId, quantity, costPerUnit,
    movementType, batchNumber = null,
    sourceDocument, reason, notes, userId,
    openQuantity, // new parameter
}) => {
    if (!quantity || quantity <= 0) throw stockError('Quantity must be greater than 0');

    const product = await Product.findById(productId);
    if (!product) throw stockError(`Product ${productId} not found`);

    if (product.status !== 'active') {
        product.status = 'active';
        await product.save();
    }

    const warehouse = await Warehouse.findById(warehouseId);
    if (!warehouse) throw stockError(`Warehouse ${warehouseId} not found`);

    // Find or create stock item
    let stockItem = await StockItem.findOne({
        productId, warehouseId, batchNumber,
    });

    const balanceBefore = stockItem?.quantities?.onHand || 0;

    if (costPerUnit === undefined || costPerUnit === null) {
        costPerUnit = stockItem?.costPerUnit || product.costs?.averageCost || product.costs?.lastPurchaseCost || 0;
    }

    let openQtyToAdd = quantity;
    let balanceQtyToAdd = 0;

    // Default incoming stock from GRNs (purchases), Farm Harvests, and Production Outputs to balanceStock (unreleased)
    // so that warehouse staff can release it to POS (openStock) when needed.
    const goesToBalanceByDefault = ['purchase_receipt', 'harvest_receipt', 'production_output', 'production_receipt'].includes(movementType);
    if (goesToBalanceByDefault) {
        openQtyToAdd = 0;
        balanceQtyToAdd = quantity;
    }

    if (openQuantity !== undefined && openQuantity !== null) {
        openQtyToAdd = Number(openQuantity);
        balanceQtyToAdd = Math.max(0, quantity - openQtyToAdd);
    }

    if (!stockItem) {
        stockItem = new StockItem({
            productId,
            productCode: product.productCode,
            productName: product.name,
            warehouseId,
            batchNumber,
            unitOfMeasure: product.unitOfMeasure,
            costPerUnit,
            quantities: {
                onHand: quantity,
                reserved: 0,
                available: openQtyToAdd,
                openStock: openQtyToAdd,
                balanceStock: balanceQtyToAdd,
            },
        });
    } else {
        // Weighted average cost
        // Negative stock has no value to average in
        const oldQty = Math.max(0, stockItem.quantities.onHand || 0);
        const oldValue = oldQty * (stockItem.costPerUnit || 0);
        const newValue = quantity * costPerUnit;
        const totalQty = oldQty + quantity;
        stockItem.costPerUnit = totalQty > 0 ? +((oldValue + newValue) / totalQty).toFixed(2) : costPerUnit;

        stockItem.quantities.openStock = (stockItem.quantities.openStock || 0) + openQtyToAdd;
        stockItem.quantities.balanceStock = (stockItem.quantities.balanceStock || 0) + balanceQtyToAdd;
        stockItem.quantities.onHand = stockItem.quantities.openStock + stockItem.quantities.balanceStock;
    }
    stockItem.lastMovementDate = new Date();
    await stockItem.save();
    checkAndAlertLowStock(productId);
    try {
        const io = getIO();
        if (io) io.emit('stock_update', { productId, warehouseId });
    } catch (_) {}

    // Record movement
    const movement = new StockMovement({
        productId,
        productCode: product.productCode,
        productName: product.name,
        batchNumber,
        movementType,
        direction: 'in',
        quantity,
        unitOfMeasure: product.unitOfMeasure,
        warehouseId,
        costPerUnit,
        totalCost: +(quantity * costPerUnit).toFixed(2),
        balanceBefore,
        balanceAfter: stockItem.quantities.onHand,
        sourceDocument,
        reason,
        notes,
        performedBy: userId,
    });
    await movement.save();

    // Update product's last purchase cost & average cost
    if (['purchase_receipt', 'opening_stock', 'production_receipt', 'production_output'].includes(movementType) && costPerUnit > 0) {
        const updateDoc = { 'costs.averageCost': await getAverageCost(productId, stockItem.costPerUnit) };
        if (movementType !== 'production_output') updateDoc['costs.lastPurchaseCost'] = costPerUnit;
        if (!product.basePrice || product.basePrice === 0) {
            updateDoc.basePrice = costPerUnit;
        }
        await Product.findByIdAndUpdate(
            productId,
            updateDoc
        );
    }

    return { stockItem, movement };
};

/** Average cost over every batch and warehouse that still holds stock */
const getAverageCost = async (productId, fallback) => {
    const items = await StockItem.find({ productId, 'quantities.onHand': { $gt: 0 } });
    const qty = items.reduce((s, i) => s + i.quantities.onHand, 0);
    const value = items.reduce((s, i) => s + i.quantities.onHand * (i.costPerUnit || 0), 0);
    return qty > 0 ? +(value / qty).toFixed(2) : fallback;
};

/**
 * Check every line of a document before any stock moves, so a short line cannot leave
 * the earlier lines deducted. The same product on two lines is added together.
 *
 * @param {Array} lines - [{ productId, warehouseId, quantity, batchNumber, name }]
 */
export const assertStockAvailable = async (lines) => {
    const needed = new Map();
    for (const line of lines) {
        const quantity = Number(line.quantity);
        if (!(quantity > 0)) throw stockError(`Quantity for "${line.name || 'item'}" must be greater than 0`);
        const key = `${line.productId}|${line.warehouseId}|${line.batchNumber || ''}`;
        const entry = needed.get(key);
        if (entry) entry.quantity += quantity;
        else needed.set(key, { ...line, quantity });
    }

    for (const line of needed.values()) {
        const filter = { productId: line.productId, warehouseId: line.warehouseId };
        if (line.batchNumber) filter.batchNumber = line.batchNumber;
        const items = await StockItem.find(filter);
        const open = +items.reduce((s, i) => s + Math.max(0, i.quantities?.openStock || 0), 0).toFixed(4);
        if (open + 1e-6 < line.quantity) {
            const balance = items.reduce((s, i) => s + Math.max(0, i.quantities?.balanceStock || 0), 0);
            const name = line.name || items[0]?.productName || 'product';
            throw stockError(
                `Insufficient stock for "${name}". Open stock: ${open}, needed: ${line.quantity}`
                + (balance > 0 ? ` (${balance} more in balance stock, release it first)` : '')
            );
        }
    }
};

/**
 * Decrease stock (sales dispatch, adjustments out, transfers out, damage).
 * Uses stock item's current cost for cost tracking.
 */
export const decreaseStock = async ({
    productId, warehouseId, quantity,
    movementType, batchNumber = null,
    sourceDocument, reason, notes, userId,
    allowNegative = false,
}) => {
    if (!quantity || quantity <= 0) throw stockError('Quantity must be greater than 0');

    const product = await Product.findById(productId);
    if (!product) throw stockError(`Product ${productId} not found`);

    // Case 1: Specific batch number requested
    if (batchNumber) {
        let stockItem = await StockItem.findOne({
            productId, warehouseId, batchNumber,
        });

        if (!stockItem) {
            if (allowNegative) {
                stockItem = new StockItem({
                    productId,
                    productCode: product.productCode,
                    productName: product.name,
                    warehouseId,
                    batchNumber,
                    unitOfMeasure: product.unitOfMeasure,
                    costPerUnit: product.costs?.lastPurchaseCost || 0,
                    quantities: { onHand: 0, reserved: 0, available: 0, openStock: 0, balanceStock: 0 },
                });
            } else {
                throw stockError(`No stock found for batch ${batchNumber} in the selected warehouse`);
            }
        }

        const balanceBefore = stockItem.quantities.onHand;
        const openStockAvailable = stockItem.quantities.openStock || 0;

        if (!allowNegative && openStockAvailable < quantity) {
            throw stockError(
                `Insufficient open stock in batch ${batchNumber}. Open stock: ${openStockAvailable}, requested: ${quantity}`
            );
        }

        if (allowNegative) {
            stockItem.quantities.openStock = (stockItem.quantities.openStock || 0) - quantity;
        } else {
            stockItem.quantities.openStock = Math.max(0, (stockItem.quantities.openStock || 0) - quantity);
        }
        stockItem.quantities.onHand = stockItem.quantities.openStock + (stockItem.quantities.balanceStock || 0);
        stockItem.lastMovementDate = new Date();
        await stockItem.save();
        checkAndAlertLowStock(productId);
        try {
            const io = getIO();
            if (io) io.emit('stock_update', { productId, warehouseId });
        } catch (_) {}

        const movement = new StockMovement({
            productId,
            productCode: product.productCode,
            productName: product.name,
            batchNumber,
            movementType,
            direction: 'out',
            quantity,
            unitOfMeasure: stockItem.unitOfMeasure,
            warehouseId,
            costPerUnit: stockItem.costPerUnit,
            totalCost: +(quantity * stockItem.costPerUnit).toFixed(2),
            balanceBefore,
            balanceAfter: stockItem.quantities.onHand,
            sourceDocument,
            reason: reason || `Stock decreased for batch ${batchNumber}`,
            notes,
            performedBy: userId,
            createdAt: new Date(),
        });
        await movement.save();

        return { stockItem, movement };
    }

    // Case 2: No specific batch number requested (FIFO depletion across batches)
    const stockItems = await StockItem.find({
        productId,
        warehouseId
    })
    .sort({ createdAt: 1 });

    const totalAvailable = stockItems.reduce((sum, item) => sum + Math.max(0, item.quantities?.openStock || 0), 0);

    if (!allowNegative && totalAvailable < quantity) {
        throw stockError(
            `Insufficient open stock. Total open stock across all batches: ${totalAvailable}, requested: ${quantity}`
        );
    }

    let remainingQty = quantity;
    let totalCostOfDepleted = 0;
    let lastModifiedStockItem = null;
    let lastMovement = null;

    const positiveItems = stockItems.filter(item => (item.quantities?.openStock || 0) > 0);

    for (const item of positiveItems) {
        if (remainingQty <= 0) break;

        const availableQty = item.quantities.openStock || 0;
        const qtyToDeduct = Math.min(availableQty, remainingQty);

        const balanceBefore = item.quantities.onHand;
        item.quantities.openStock = (item.quantities.openStock || 0) - qtyToDeduct;
        item.quantities.onHand = item.quantities.openStock + (item.quantities.balanceStock || 0);
        item.lastMovementDate = new Date();
        await item.save();
        try {
            const io = getIO();
            if (io) io.emit('stock_update', { productId, warehouseId });
        } catch (_) {}

        remainingQty -= qtyToDeduct;
        totalCostOfDepleted += qtyToDeduct * item.costPerUnit;
        lastModifiedStockItem = item;

        const movement = new StockMovement({
            productId,
            productCode: product.productCode,
            productName: product.name,
            batchNumber: item.batchNumber,
            movementType,
            direction: 'out',
            quantity: qtyToDeduct,
            unitOfMeasure: item.unitOfMeasure,
            warehouseId,
            costPerUnit: item.costPerUnit,
            totalCost: +(qtyToDeduct * item.costPerUnit).toFixed(2),
            balanceBefore,
            balanceAfter: item.quantities.onHand,
            sourceDocument,
            reason: reason || `FIFO depletion of batch ${item.batchNumber || 'Standard'}`,
            notes,
            performedBy: userId,
            createdAt: new Date(),
        });
        await movement.save();
        lastMovement = movement;
    }

    // If there is still remaining quantity to deduct (only possible if allowNegative is true)
    if (remainingQty > 0) {
        let targetItem = stockItems[0];
        if (!targetItem) {
            targetItem = new StockItem({
                productId,
                productCode: product.productCode,
                productName: product.name,
                warehouseId,
                batchNumber: null,
                unitOfMeasure: product.unitOfMeasure,
                costPerUnit: product.costs?.lastPurchaseCost || 0,
                quantities: { onHand: 0, reserved: 0, available: 0, openStock: 0, balanceStock: 0 },
            });
        }

        const balanceBefore = targetItem.quantities.onHand;
        targetItem.quantities.openStock = (targetItem.quantities.openStock || 0) - remainingQty;
        targetItem.quantities.onHand = targetItem.quantities.openStock + (targetItem.quantities.balanceStock || 0);
        targetItem.lastMovementDate = new Date();
        await targetItem.save();

        totalCostOfDepleted += remainingQty * targetItem.costPerUnit;
        lastModifiedStockItem = targetItem;

        const movement = new StockMovement({
            productId,
            productCode: product.productCode,
            productName: product.name,
            batchNumber: targetItem.batchNumber,
            movementType,
            direction: 'out',
            quantity: remainingQty,
            unitOfMeasure: targetItem.unitOfMeasure,
            warehouseId,
            costPerUnit: targetItem.costPerUnit,
            totalCost: +(remainingQty * targetItem.costPerUnit).toFixed(2),
            balanceBefore,
            balanceAfter: targetItem.quantities.onHand,
            sourceDocument,
            reason: reason || `Negative stock depletion of batch ${targetItem.batchNumber || 'Standard'}`,
            notes,
            performedBy: userId,
            createdAt: new Date(),
        });
        await movement.save();
        lastMovement = movement;
    }

    checkAndAlertLowStock(productId);

    // Return virtual stock item with weighted average cost of depleted items
    const virtualStockItem = lastModifiedStockItem.toObject ? lastModifiedStockItem.toObject() : { ...lastModifiedStockItem };
    virtualStockItem.costPerUnit = quantity > 0 ? +(totalCostOfDepleted / quantity).toFixed(2) : 0;

    return { stockItem: virtualStockItem, movement: lastMovement };
};

/**
 * Take back stock that was added by a manufacturing record (quantity corrected down, or record removed).
 * Uses unreleased balance stock first, then open stock that is not reserved. Never goes below zero.
 */
export const reverseManufacturedStock = async ({
    productId, warehouseId, quantity, sourceDocument, reason, userId,
}) => {
    const stockItem = await StockItem.findOne({ productId, warehouseId, batchNumber: null });
    const available = getReversibleQuantity(stockItem);
    if (available < quantity) {
        throw stockError(`Only ${available} left in stock, cannot take back ${quantity}`);
    }

    const balanceBefore = stockItem.quantities.onHand;
    const fromBalance = Math.min(Math.max(0, stockItem.quantities.balanceStock || 0), quantity);
    stockItem.quantities.balanceStock = +((stockItem.quantities.balanceStock || 0) - fromBalance).toFixed(2);
    stockItem.quantities.openStock = +((stockItem.quantities.openStock || 0) - (quantity - fromBalance)).toFixed(2);
    // Set here too: the save hook treats 0 open + 0 balance with a positive onHand as a legacy item.
    stockItem.quantities.onHand = stockItem.quantities.openStock + stockItem.quantities.balanceStock;
    stockItem.lastMovementDate = new Date();
    await stockItem.save();
    checkAndAlertLowStock(productId);
    try {
        const io = getIO();
        if (io) io.emit('stock_update', { productId, warehouseId });
    } catch (_) {}

    const movement = await StockMovement.create({
        productId,
        productCode: stockItem.productCode,
        productName: stockItem.productName,
        movementType: 'production_output',
        direction: 'out',
        quantity,
        unitOfMeasure: stockItem.unitOfMeasure,
        warehouseId,
        costPerUnit: stockItem.costPerUnit,
        totalCost: +(quantity * stockItem.costPerUnit).toFixed(2),
        balanceBefore,
        balanceAfter: stockItem.quantities.onHand,
        sourceDocument,
        reason,
        performedBy: userId,
    });

    return { stockItem, movement };
};

export const getReversibleQuantity = (stockItem) => {
    if (!stockItem) return 0;
    const { openStock = 0, balanceStock = 0, reserved = 0 } = stockItem.quantities;
    return +(Math.max(0, balanceStock) + Math.max(0, openStock - reserved)).toFixed(2);
};

/**
 * Reserve stock (called when sales order is approved).
 * Increases reserved qty; decreases available. Does not change onHand.
 */
export const reserveStock = async ({
    productId, warehouseId, quantity,
    sourceDocument, userId,
}) => {
    let stockItem = await StockItem.findOne({
        productId, warehouseId, batchNumber: { $in: [null, ''] },
    });
    if (!stockItem) {
        stockItem = await StockItem.findOne({ productId, warehouseId });
    }

    if (!stockItem) throw stockError(`No stock found for product in selected warehouse`);

    const available = stockItem.quantities.onHand - stockItem.quantities.reserved;
    if (available < quantity) {
        throw stockError(
            `Insufficient available stock. Available: ${available}, requested: ${quantity}`
        );
    }

    stockItem.quantities.reserved += quantity;
    await stockItem.save();

    const reservation = new StockReservation({
        productId,
        warehouseId,
        quantity,
        unitOfMeasure: stockItem.unitOfMeasure,
        sourceDocument,
        reservedBy: userId,
    });
    await reservation.save();

    return { stockItem, reservation };
};

/**
 * Release reservations for a source document (e.g., when order cancelled).
 */
export const releaseReservations = async ({ sourceDocumentId, reason = '' }) => {
    const reservations = await StockReservation.find({
        'sourceDocument.id': sourceDocumentId,
        status: 'active',
    });

    for (const r of reservations) {
        const stockItem = await StockItem.findOne({
            productId: r.productId,
            warehouseId: r.warehouseId,
            batchNumber: r.batchNumber,
        });

        if (stockItem) {
            stockItem.quantities.reserved = Math.max(0, stockItem.quantities.reserved - r.quantity);
            await stockItem.save();
        }

        r.status = 'cancelled';
        r.cancelledAt = new Date();
        r.cancellationReason = reason;
        await r.save();
    }

    return reservations.length;
};

/**
 * Fulfill reservations (called when order is dispatched).
 * Releases reservation + decreases onHand stock + creates movement.
 */
export const fulfillReservations = async ({
    sourceDocumentId, sourceDocumentNumber, userId,
}) => {
    const reservations = await StockReservation.find({
        'sourceDocument.id': sourceDocumentId,
        status: 'active',
    });

    for (const r of reservations) {
        // Release reservation
        const stockItem = await StockItem.findOne({
            productId: r.productId,
            warehouseId: r.warehouseId,
            batchNumber: r.batchNumber,
        });

        if (stockItem) {
            stockItem.quantities.reserved = Math.max(0, stockItem.quantities.reserved - r.quantity);
            await stockItem.save();
        }

        // Decrease stock (dispatch)
        await decreaseStock({
            productId: r.productId,
            warehouseId: r.warehouseId,
            quantity: r.quantity,
            movementType: 'sale_dispatch',
            batchNumber: r.batchNumber,
            sourceDocument: {
                type: 'sales_order',
                id: sourceDocumentId,
                number: sourceDocumentNumber,
            },
            userId,
        });

        r.status = 'fulfilled';
        r.fulfilledAt = new Date();
        await r.save();
    }

    return reservations.length;
};

/**
 * Get available stock for a product at a warehouse.
 */
export const getAvailableStock = async (productId, warehouseId) => {
    const items = await StockItem.find({ productId, warehouseId });
    const onHand = items.reduce((s, i) => s + (i.quantities?.onHand || 0), 0);
    const reserved = items.reduce((s, i) => s + (i.quantities?.reserved || 0), 0);
    return {
        onHand,
        reserved,
        available: Math.max(0, onHand - reserved),
    };
};