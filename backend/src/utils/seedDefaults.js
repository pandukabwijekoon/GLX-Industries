import UnitOfMeasure from '../models/UnitOfMeasure.js';
import Category from '../models/Category.js';
import Warehouse from '../models/Warehouse.js';
import Holiday from '../models/Holiday.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';
import Employee from '../models/Employee.js';
import Settings from '../models/Settings.js';
import { increaseStock } from '../services/stockService.js';
import { seedPermissions } from './seedPermissions.js';

const defaultUoms = [
    { name: 'Piece', symbol: 'pc', type: 'count' },
    { name: 'Box', symbol: 'box', type: 'count' },
    { name: 'Carton', symbol: 'ctn', type: 'count' },
    { name: 'Dozen', symbol: 'dz', type: 'count' },
    { name: 'Pair', symbol: 'pr', type: 'count' },
    { name: 'Kilogram', symbol: 'kg', type: 'weight' },
    { name: 'Gram', symbol: 'g', type: 'weight' },
    { name: 'Metric Ton', symbol: 'MT', type: 'weight' },
    { name: 'Pound', symbol: 'lb', type: 'weight' },
    { name: 'Liter', symbol: 'L', type: 'volume' },
    { name: 'Milliliter', symbol: 'ml', type: 'volume' },
    { name: 'Meter', symbol: 'm', type: 'length' },
    { name: 'Centimeter', symbol: 'cm', type: 'length' },
    { name: 'Foot', symbol: 'ft', type: 'length' },
    { name: 'Square Meter', symbol: 'sqm', type: 'area' },
    { name: 'Hour', symbol: 'hr', type: 'time' },
];

const defaultCategories = [
    { name: 'Aluminium Profiles', code: 'ALU', type: 'raw_material', displayOrder: 1 },
    { name: 'Glass Sheets', code: 'GLS', type: 'raw_material', displayOrder: 2 },
    { name: 'Accessories & Hardware', code: 'ACC', type: 'raw_material', displayOrder: 3 },
    { name: 'Consumables & Seals', code: 'CNS', type: 'raw_material', displayOrder: 4 },
    { name: 'Finished Doors & Windows', code: 'FIN', type: 'finished_good', displayOrder: 5 },
    { name: 'General', code: 'GEN', type: 'both', displayOrder: 6 },
];

const defaultWarehouse = {
    warehouseCode: 'MAIN',
    name: 'Main Warehouse',
    type: 'main',
    address: {
        line1: 'Configure address in settings',
        city: 'Colombo',
        country: 'Sri Lanka',
    },
    zones: [
        { code: 'RCV', name: 'Receiving Zone', type: 'receiving' },
        { code: 'STG', name: 'Storage Zone', type: 'storage' },
        { code: 'DSP', name: 'Dispatch Zone', type: 'dispatch' },
    ],
    capabilities: {
        canShipDirectly: true,
        canReceiveGoods: true,
    },
    isDefault: true,
    isActive: true,
};

const seedSriLankaHolidays = async () => {
    const existing = await Holiday.countDocuments();
    if (existing > 0) {
        console.log('✓ Holidays already seeded, skipping');
        return;
    }

    const holidays2026 = [
        { name: 'Duruthu Full Moon Poya Day', date: '2026-01-03', type: 'poya' },
        { name: 'Tamil Thai Pongal Day', date: '2026-01-14', type: 'religious' },
        { name: 'Independence Day', date: '2026-02-04', type: 'national' },
        { name: 'Navam Full Moon Poya Day', date: '2026-02-01', type: 'poya' },
        { name: 'Mahasivarathri Day', date: '2026-02-15', type: 'religious' },
        { name: 'Medin Full Moon Poya Day', date: '2026-03-03', type: 'poya' },
        { name: 'Bak Full Moon Poya Day', date: '2026-04-01', type: 'poya' },
        { name: 'Day prior to Sinhala and Tamil New Year', date: '2026-04-13', type: 'national' },
        { name: 'Sinhala and Tamil New Year Day', date: '2026-04-14', type: 'national' },
        { name: 'Good Friday', date: '2026-04-03', type: 'religious' },
        { name: 'May Day (Labour Day)', date: '2026-05-01', type: 'national' },
        { name: 'Vesak Full Moon Poya Day', date: '2026-05-01', type: 'poya' },
        { name: 'Day following Vesak', date: '2026-05-02', type: 'poya' },
        { name: 'Poson Full Moon Poya Day', date: '2026-05-31', type: 'poya' },
        { name: 'Esala Full Moon Poya Day', date: '2026-06-29', type: 'poya' },
        { name: 'Nikini Full Moon Poya Day', date: '2026-07-29', type: 'poya' },
        { name: 'Binara Full Moon Poya Day', date: '2026-08-27', type: 'poya' },
        { name: 'Vap Full Moon Poya Day', date: '2026-09-26', type: 'poya' },
        { name: 'Deepavali', date: '2026-10-20', type: 'religious' },
        { name: 'Il Full Moon Poya Day', date: '2026-10-25', type: 'poya' },
        { name: 'Unduvap Full Moon Poya Day', date: '2026-11-24', type: 'poya' },
        { name: 'Christmas Day', date: '2026-12-25', type: 'religious' },
    ];

    for (const h of holidays2026) {
        await Holiday.create({
            name: h.name,
            date: new Date(h.date),
            type: h.type,
            isActive: true,
        });
    }

    console.log(`✓ Seeded ${holidays2026.length} Sri Lanka holidays for 2026`);
};

const seedAdminUser = async () => {
    const existing = await User.countDocuments();
    if (existing > 0) {
        console.log('✓ Users already exist, skipping admin seed');
        return;
    }

    await User.create({
        firstName: 'Admin',
        lastName: 'User',
        email: 'admin@example.com',
        phone: '+94771234567',
        password: 'Admin123!',
        role: 'admin',
    });

    console.log('✓ Seeded default admin user (admin@example.com)');
};

export const seedDefaults = async () => {
    try {
        const uomCount = await UnitOfMeasure.countDocuments();
        if (uomCount === 0) {
            await UnitOfMeasure.insertMany(defaultUoms);
            console.log(`✓ Seeded ${defaultUoms.length} Units of Measure`);
        }

        const catCount = await Category.countDocuments();
        if (catCount === 0) {
            await Category.insertMany(defaultCategories);
            console.log(`✓ Seeded ${defaultCategories.length} default Categories`);
        }

        const warehouseCount = await Warehouse.countDocuments();
        if (warehouseCount === 0) {
            await Warehouse.create(defaultWarehouse);
            console.log(`✓ Seeded default Warehouse (MAIN)`);
        }

        await seedAdminUser();
        await seedSriLankaHolidays();
        await seedPermissions();

        // Ensure default Settings exist with EUR (€) and migrate legacy GLX branding to ITALANKA ABRASIVES
        const existingSettings = await Settings.findOne();
        if (!existingSettings) {
            await Settings.create({
                companyName: 'ITALANKA ABRASIVES',
                companyAddress: 'ABRASIVI LOMBARDA SRLS, Via Caravaggio 31, 20851 Lissone (MB), Italy',
                companyPhone: '+39 331 999 1293',
                companyWebsite: 'www.italankaabrasives.com',
                companyEmail: 'info@italankaabrasives.com',
                currency: 'EUR',
                currencySymbol: '€',
                language: 'en',
                defaultTaxRate: 22,
            });
        } else {
            let needsSave = false;
            if (!existingSettings.companyName || /glx/i.test(existingSettings.companyName)) {
                existingSettings.companyName = 'ITALANKA ABRASIVES';
                needsSave = true;
            }
            if (!existingSettings.companyWebsite || /glx/i.test(existingSettings.companyWebsite)) {
                existingSettings.companyWebsite = 'www.italankaabrasives.com';
                needsSave = true;
            }
            if (existingSettings.companyEmail && /glx/i.test(existingSettings.companyEmail)) {
                existingSettings.companyEmail = 'info@italankaabrasives.com';
                needsSave = true;
            }
            if (!existingSettings.companyAddress || /ja[\s-]*ela|negambo|negoda|seeduwa|weliweriya|sri lanka|colombo/i.test(existingSettings.companyAddress)) {
                existingSettings.companyAddress = 'ABRASIVI LOMBARDA SRLS, Via Caravaggio 31, 20851 Lissone (MB), Italy';
                needsSave = true;
            }
            if (!existingSettings.companyPhone || /071\s*6666|011\s*740|0777\s*140|\+94/i.test(existingSettings.companyPhone)) {
                existingSettings.companyPhone = '+39 331 999 1293';
                needsSave = true;
            }
            if (needsSave) {
                await existingSettings.save();
            }
        }

        // Seed starter catalog, employees, customers & POS stock if database has 0 products
        const prodCount = await Product.countDocuments();
        if (prodCount === 0) {
            const adminUser = await User.findOne({ role: 'admin' });
            const mainWh = await Warehouse.findOne({ isActive: true });
            const categories = await Category.find();
            const findCat = (code) => categories.find((c) => c.code === code)?._id || categories[0]?._id;

            await Customer.insertMany([
                {
                    customerCode: 'CUST-0001',
                    displayName: 'Walk-In Counter Customer',
                    legalName: 'Walk-In Counter Customer',
                    status: 'active',
                    paymentTerms: { type: 'cod', creditDays: 0, creditLimit: 0 },
                },
                {
                    customerCode: 'CUST-0002',
                    displayName: 'Officine Meccaniche Rossi S.r.l.',
                    legalName: 'Officine Meccaniche Rossi S.r.l.',
                    primaryContact: { name: 'Marco Rossi', phone: '+39 02 9876543', email: 'info@officinerossi.it' },
                    status: 'active',
                    paymentTerms: { type: 'credit', creditDays: 30, creditLimit: 25000 },
                },
            ]).catch(() => {});

            await Employee.insertMany([
                { employeeCode: 'EMP-101', firstName: 'Marco', lastName: 'Rossi', status: 'active', nationality: 'Italian' },
                { employeeCode: 'EMP-102', firstName: 'Luca', lastName: 'Bianchi', status: 'active', nationality: 'Italian' },
                { employeeCode: 'EMP-103', firstName: 'Giulia', lastName: 'Conti', status: 'active', nationality: 'Italian' },
            ]).catch(() => {});

            const sampleProducts = [
                { productCode: 'MFG-ALU-001', sku: 'MFG-ALU-001', barcode: '0001', name: 'Aluminium Box Profile 50x50mm', categoryId: findCat('ALU'), unitOfMeasure: 'pc', basePrice: 48.50, canBeManufactured: true, canBeSold: true, status: 'active', tags: ['manufacturing_list'], qty: 42 },
                { productCode: 'MFG-ALU-002', sku: 'MFG-ALU-002', barcode: '0002', name: 'Anodized Aluminium Sheet 1.5mm', categoryId: findCat('ALU'), unitOfMeasure: 'pc', basePrice: 125.00, canBeManufactured: true, canBeSold: true, status: 'active', tags: ['manufacturing_list'], qty: 18 },
                { productCode: 'MFG-DOOR-003', sku: 'MFG-DOOR-003', barcode: '0003', name: 'Rear Cargo Door Frame Assembly', categoryId: findCat('FIN'), unitOfMeasure: 'set', basePrice: 390.00, canBeManufactured: true, canBeSold: true, status: 'active', tags: ['manufacturing_list'], qty: 9 },
                { productCode: 'ACC-LCK-004', sku: 'ACC-LCK-004', barcode: '0004', name: 'Stainless Steel Heavy Lock & Hinge Kit', categoryId: findCat('ACC'), unitOfMeasure: 'set', basePrice: 74.90, canBeManufactured: true, canBeSold: true, status: 'active', tags: ['manufacturing_list'], qty: 4 },
                { productCode: 'CNS-SEL-005', sku: 'CNS-SEL-005', barcode: '0005', name: 'Industrial Polyurethane Body Sealant', categoryId: findCat('CNS'), unitOfMeasure: 'pc', basePrice: 16.50, canBeManufactured: false, canBeSold: true, status: 'active', qty: 65 },
                { productCode: 'ACC-LED-006', sku: 'ACC-LED-006', barcode: '0006', name: '24V Waterproof LED Interior Strip Light', categoryId: findCat('ACC'), unitOfMeasure: 'pc', basePrice: 29.00, canBeManufactured: false, canBeSold: true, status: 'active', qty: 0 },
            ];

            for (const sp of sampleProducts) {
                const { qty, ...prodFields } = sp;
                const created = await Product.create({
                    ...prodFields,
                    currency: 'EUR',
                    tax: { taxable: true, taxRate: 22 },
                    createdBy: adminUser?._id,
                });
                if (qty > 0 && mainWh) {
                    await increaseStock({
                        productId: created._id,
                        warehouseId: mainWh._id,
                        quantity: qty,
                        openQuantity: qty,
                        costPerUnit: +(sp.basePrice * 0.65).toFixed(2),
                        movementType: 'opening_stock',
                        sourceDocument: { type: 'opening_stock', number: 'INIT' },
                        reason: 'Initial POS stock seed',
                        userId: adminUser?._id,
                    });
                }
            }
            console.log('✓ Seeded starter customers, employees, and products with POS stock');
        }

    } catch (error) {
        console.error('Seed error:', error.message);
    }
};