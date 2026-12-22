import express from 'express';
import {
    createDamage, getDamages, getDamageById, writeOffDamage, getDamageSummary,
    updateDamage, deleteDamage,
} from '../controllers/damageController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requirePermission } from '../middleware/permissionMiddleware.js';

const router = express.Router();
router.use(protect);

router.get('/summary', requirePermission('reports.inventory'), getDamageSummary);

router.route('/')
    .get(requirePermission('damages.view'), getDamages)
    .post(requirePermission('damages.manage'), createDamage);

router.route('/:id')
    .get(requirePermission('damages.view'), getDamageById)
    .put(requirePermission('damages.manage'), updateDamage)
    .delete(requirePermission('damages.manage'), deleteDamage);
router.patch('/:id/write-off', requirePermission('damages.manage'), writeOffDamage);

export default router;