import express from 'express';
import {
    getManufacturingProducts,
    addManufacturingItem,
    saveManufacturingProducts,
    deleteManufacturingRecord,
} from '../controllers/manufacturingProductController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getManufacturingProducts);
router.post('/items', addManufacturingItem);
router.post('/save', saveManufacturingProducts);
router.delete('/:id', deleteManufacturingRecord);

export default router;
