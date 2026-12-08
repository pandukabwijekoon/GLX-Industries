import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema({
    companyName: {
        type: String,
        required: false,
        default: 'ITALANKA ABRASIVES'
    },
    companyAddress: { type: String, default: 'ABRASIVI LOMBARDA SRLS, Via Caravaggio 31, 20851 Lissone (MB), Italy' },
    companyPhone: { type: String, default: '+39 331 999 1293' },
    companyEmail: String,
    companyWebsite: {
        type: String,
        default: 'www.italankaabrasives.com'
    },
    companyLogo: String,
    taxId: String,
    currency: {
        type: String,
        default: 'EUR'
    },
    currencySymbol: {
        type: String,
        default: '€'
    },
    language: {
        type: String,
        enum: ['en', 'it'],
        default: 'en'
    },
    bossSignature: {
        type: String,
        default: ''
    },
    companySeal: {
        type: String,
        default: ''
    },
    bossTitle: {
        type: String,
        default: 'Authorized Signature / Managing Director'
    },
    defaultTaxRate: {
        type: Number,
        default: 22
    },
    lowStockThreshold: {
        type: Number,
        default: 10
    },
    appHubPinnedPaths: {
        type: [String],
        default: ['/manufacturing-products', '/invoices', '/customers', '/pos']
    },
    // Custom Print Templates
    invoiceCustomTemplateUrl: String,
    quotationCustomTemplateUrl: String,
    activeInvoiceTemplate: {
        enum: ['default', 'custom'],
        type: String,
        default: 'default'
    },
    activeQuotationTemplate: {
        enum: ['default', 'custom'],
        type: String,
        default: 'default'
    },
    // Default Shift Times & Rate for Manual Attendance
    defaultOnTime: {
        type: String,
        default: '08:00'
    },
    defaultOffTime: {
        type: String,
        default: '18:00'
    },
    defaultHourlyRate: {
        type: Number,
        default: 260
    },
    // Salary Payment Configuration
    salaryPaymentDay: {
        type: Number,
        default: 25,
        min: 1,
        max: 31,
        description: 'Day of month when salary is paid (1-31)'
    },
    salaryPaymentDayType: {
        type: String,
        enum: ['fixed_day', 'last_working_day'],
        default: 'fixed_day',
        description: 'Whether to pay on fixed day or last working day of month'
    },
    allowEarlySalaryPayment: {
        type: Boolean,
        default: false,
        description: 'Allow salary payment before scheduled date'
    },
    // Manual Attendance Salary Policies & Statutory EPF/ETF Rates
    salaryPolicies: {
        type: Array,
        default: []
    },
    epfEmployeeRate: {
        type: Number,
        default: 8
    },
    epfEmployerRate: {
        type: Number,
        default: 12
    },
    etfEmployerRate: {
        type: Number,
        default: 3
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, { timestamps: true });

const Settings = mongoose.model('Settings', settingsSchema);
export default Settings;
