import mongoose from 'mongoose';

const manufacturingProductRecordSchema = new mongoose.Schema(
    {
        dateKey: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        date: {
            type: Date,
            required: true,
            index: true,
        },
        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Product',
            default: null,
            index: true,
        },
        itemCode: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
        },
        itemName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 250,
        },
        manufacturingQty: {
            type: Number,
            required: true,
            min: [0, 'Manufacturing quantity cannot be negative'],
        },
        manufacturingPerson: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200,
        },
        employeeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Employee',
            default: null,
        },
        specialNote: {
            type: String,
            trim: true,
            default: '',
            maxlength: 1000,
        },
        // Quantity this record has already added to stock, and the warehouse it went to.
        // Editing the record moves stock by the difference; deleting it takes this amount back.
        stockedQty: {
            type: Number,
            default: 0,
            min: 0,
        },
        stockWarehouseId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Warehouse',
            default: null,
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
        },
    },
    { timestamps: true }
);

manufacturingProductRecordSchema.index({ dateKey: 1, itemCode: 1 }, { unique: true });

const ManufacturingProductRecord = mongoose.model(
    'ManufacturingProductRecord',
    manufacturingProductRecordSchema
);

export default ManufacturingProductRecord;
