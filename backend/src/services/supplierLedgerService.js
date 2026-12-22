import Supplier from '../models/Supplier.js';

/**
 * Move what we owe a supplier. Positive = we owe more (bill), negative = we owe less (payment, credit).
 * Can go below zero when the supplier was paid in advance.
 */
export const adjustSupplierBalance = async (supplierId, delta) => {
    const amount = +Number(delta || 0).toFixed(2);
    if (!supplierId || !amount) return null;

    const supplier = await Supplier.findById(supplierId);
    if (!supplier) return null;

    supplier.balanceDueLKR = +((supplier.balanceDueLKR || 0) + amount).toFixed(2);
    await supplier.save();
    return supplier;
};
