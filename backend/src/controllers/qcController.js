import asyncHandler from 'express-async-handler';
import QCResult from '../models/QCResult.js';
import ProductionBatch from '../models/ProductionBatch.js';
import { createAuditLog } from '../utils/auditLogger.js';
import { createNotification } from '../services/notificationService.js';

/**
 * @desc    Record QC Result for a batch
 * @route   POST /api/qc/results
 * @access  Private (QC Staff/Admin)
 */
export const recordQCResult = asyncHandler(async (req, res) => {
    const { batchId, results, overallResult, remarks } = req.body;

    const batch = await ProductionBatch.findById(batchId);
    if (!batch) {
        res.status(404);
        throw new Error('Batch not found');
    }

    const passed = ['pass', 'approved'].includes(overallResult);
    const qcResult = await QCResult.create({
        batch: batch._id,
        parameterResults: Array.isArray(results) ? results : [],
        overallResult: passed ? 'approved' : 'rejected',
        inspectedAt: new Date(),
        notes: remarks,
        createdBy: req.user._id,
    });

    // Update batch status based on QC result
    batch.status = passed ? 'qc_passed' : 'qc_failed';
    batch.qcStatus = passed ? 'approved' : 'rejected';
    batch.qcResultId = qcResult._id;
    await batch.save();

    // Create notification for production team
    createNotification({
        recipient: batch.createdBy,
        type: passed ? 'notification:qc_passed' : 'notification:qc_failed',
        title: `QC ${passed ? 'Passed' : 'Failed'}`,
        message: `Batch ${batch.batchNo} has ${passed ? 'passed' : 'failed'} quality control checks.`,
        link: `/manufacturing/batches/${batch._id}`
    });

    createAuditLog({
        action: 'create',
        module: 'manufacturing',
        documentId: qcResult._id,
        documentCode: batch.batchNo,
        description: `Recorded QC result for batch: ${batch.batchNo} (${qcResult.overallResult})`,
        req
    });

    res.status(201).json({ success: true, data: qcResult });
});

/**
 * @desc    Get QC results for a batch
 * @route   GET /api/qc/results/:batchId
 * @access  Private
 */
export const getQCResultsByBatch = asyncHandler(async (req, res) => {
    const results = await QCResult.find({ batch: req.params.batchId })
        .populate('createdBy', 'firstName lastName')
        .sort({ inspectedAt: -1 });
    
    res.json({ success: true, data: results });
});
