/** Invoices that count as sales: not a proforma, a draft or a cancelled invoice */
export const SALES_INVOICE = { deletedAt: null, invoiceType: { $ne: 'proforma' }, status: { $nin: ['cancelled', 'draft'] } };

/** Invoices the customer still has to pay */
export const OPEN_PAYMENT_STATUSES = ['unpaid', 'partially_paid', 'overdue', 'Unpaid', 'Partially Paid', 'Overdue', 'partially paid'];
export const RECEIVABLE_INVOICE = {
    deletedAt: null, invoiceType: { $ne: 'proforma' }, status: { $ne: 'cancelled' }, paymentStatus: { $in: OPEN_PAYMENT_STATUSES },
};

/** Money that moved in or out of the company: not a cancelled payment or a transfer between own accounts */
export const CASH_PAYMENT = { deletedAt: null, status: { $ne: 'cancelled' }, voucherCategory: { $ne: 'bank_transfer' } };
