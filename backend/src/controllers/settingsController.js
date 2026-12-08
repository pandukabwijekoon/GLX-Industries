import asyncHandler from 'express-async-handler';
import Settings from '../models/Settings.js';

// @desc    Get system settings
// @route   GET /api/settings
// @access  Private
export const getSettings = asyncHandler(async (req, res) => {
    let settings = await Settings.findOne();
    if (!settings) {
        settings = await Settings.create({ companyName: 'ITALANKA ABRASIVES' });
    }
    if (!settings.appHubPinnedPaths) {
        settings.appHubPinnedPaths = ['/manufacturing-products', '/invoices', '/customers', '/pos'];
    }
    res.json({ success: true, data: settings });
});

// @desc    Update localization preferences (currency, currencySymbol, language)
// @route   PATCH /api/settings/localization
// @access  Private (all authenticated users)
export const updateLocalizationPreferences = asyncHandler(async (req, res) => {
    const { currency, currencySymbol, language } = req.body;
    let settings = await Settings.findOne();
    if (!settings) {
        settings = new Settings({ companyName: 'ITALANKA ABRASIVES' });
    }
    if (currency && String(currency).trim()) {
        settings.currency = String(currency).trim().toUpperCase();
    }
    if (currencySymbol && String(currencySymbol).trim()) {
        settings.currencySymbol = String(currencySymbol).trim();
    }
    if (language && ['en', 'it'].includes(String(language).toLowerCase())) {
        settings.language = String(language).toLowerCase();
    }
    settings.updatedBy = req.user?._id;
    await settings.save();
    res.json({ success: true, data: settings });
});

// @desc    Update system settings
// @route   PUT /api/settings
// @access  Private/Admin
export const updateSettings = asyncHandler(async (req, res) => {
    if (req.body.bossSignature && req.body.bossSignature.length > 3 * 1024 * 1024) {
        res.status(400);
        throw new Error('Signature image payload exceeds maximum allowed size (2MB)');
    }

    if (req.body.companySeal && req.body.companySeal.length > 3 * 1024 * 1024) {
        res.status(400);
        throw new Error('Company seal image payload exceeds maximum allowed size (2MB)');
    }

    if (req.body.quotationCustomTemplateUrl && req.body.quotationCustomTemplateUrl.length > 8 * 1024 * 1024) {
        res.status(400);
        throw new Error('Quotation template image payload exceeds maximum allowed size (5MB)');
    }

    if (req.body.invoiceCustomTemplateUrl && req.body.invoiceCustomTemplateUrl.length > 8 * 1024 * 1024) {
        res.status(400);
        throw new Error('Invoice template image payload exceeds maximum allowed size (5MB)');
    }

    let settings = await Settings.findOne();
    
    if (!settings) {
        settings = new Settings(req.body);
    } else {
        Object.assign(settings, req.body);
    }

    settings.updatedBy = req.user._id;
    await settings.save();

    res.json({ success: true, data: settings });
});
