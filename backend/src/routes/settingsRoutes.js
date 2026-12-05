import express from 'express';
import { getSettings, updateSettings, updateLocalizationPreferences } from '../controllers/settingsController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requirePermission } from '../middleware/permissionMiddleware.js';

const router = express.Router();

router.use(protect);

router.route('/')
    .get(getSettings)
    .put(requirePermission('admin.settings'), updateSettings);

router.patch('/localization', updateLocalizationPreferences);

export default router;
