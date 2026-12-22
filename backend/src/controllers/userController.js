import asyncHandler from 'express-async-handler';
import User from '../models/User.js';
import path from 'path';
import { escapeRegex } from '../utils/regex.js';

export const uploadUserDocument = asyncHandler(async (req, res) => {
    if (!req.file) {
        res.status(400);
        throw new Error('No file uploaded');
    }

    const user = await User.findById(req.params.id);
    if (!user) {
        res.status(404);
        throw new Error('User not found');
    }

    const documentPath = `/uploads/user-documents/${req.file.filename}`;
    const documentType = req.body.documentType || 'other';
    
    user.document = documentPath;
    user.documentType = documentType;
    await user.save();

    res.json({ success: true, data: { document: documentPath, documentType } });
});

export const deleteUserDocument = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) {
        res.status(404);
        throw new Error('User not found');
    }

    user.document = null;
    user.documentType = null;
    await user.save();

    res.json({ success: true, message: 'Document deleted successfully' });
});

export const getUsers = asyncHandler(async (req, res) => {
    const { role, search, isActive, page = 1, limit = 100 } = req.query;
    const filter = {};

    if (role) filter.role = role;
    if (isActive !== undefined && isActive !== '' && isActive !== null) {
        filter.isActive = isActive === 'true' || isActive === true;
    }
    if (search) {
        filter.$or = [
            { firstName: { $regex: escapeRegex(search), $options: 'i' } },
            { lastName: { $regex: escapeRegex(search), $options: 'i' } },
            { email: { $regex: escapeRegex(search), $options: 'i' } },
        ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [users, total] = await Promise.all([
        User.find(filter).sort({ firstName: 1 }).skip(skip).limit(Number(limit)),
        User.countDocuments(filter),
    ]);

    res.json({ success: true, count: users.length, total, data: users });
});

export const getUserById = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) { res.status(404); throw new Error('User not found'); }
    res.json({ success: true, data: user });
});

export const updateUser = asyncHandler(async (req, res) => {
    const { firstName, lastName, phone, role, isActive, permissions, signature, jobTitle } = req.body;
    const updateData = { firstName, lastName, phone, role, isActive, permissions };
    if (signature !== undefined) updateData.signature = signature;
    if (jobTitle !== undefined) updateData.jobTitle = jobTitle;

    const user = await User.findByIdAndUpdate(
        req.params.id,
        updateData,
        { new: true, runValidators: true }
    );
    if (!user) { res.status(404); throw new Error('User not found'); }
    res.json({ success: true, data: user });
});

export const deleteUser = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) { res.status(404); throw new Error('User not found'); }
    if (user._id.toString() === req.user._id.toString()) {
        res.status(400); throw new Error('Cannot delete yourself');
    }
    user.deletedAt = new Date();
    user.isActive = false;
    await user.save();
    res.json({ success: true, message: 'User deleted' });
});