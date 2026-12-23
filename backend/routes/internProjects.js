const express = require('express');
const router = express.Router();
const InternProject = require('../models/InternProject');
const { protect } = require('../middleware/auth');
const { requireScreenAccess } = require('../middleware/screenAccess');

// Get all intern projects (newest first) — admin + teachers (read only)
router.get('/', protect, async (req, res) => {
    if (!['admin', 'teacher'].includes(req.user.role)) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    try {
        const projects = await InternProject.find().sort({ createdAt: -1 });
        res.json({ success: true, data: projects });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Mutations: admin always; teacher only if assigned 'intern_project_list'
router.use(protect, requireScreenAccess('intern_project_list'));

// Create intern project
router.post('/', async (req, res) => {
    try {
        const { title, description, counts, categories, links, details } = req.body;
        if (!title || !String(title).trim()) {
            return res.status(400).json({ success: false, message: 'Title is required' });
        }
        if (!Array.isArray(categories) || !categories.length) {
            return res.status(400).json({ success: false, message: 'Select at least one category' });
        }
        const normalizedTitle = String(title).trim();
        const existing = await InternProject.findOne({
            title: { $regex: `^${normalizedTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
        });
        if (existing) {
            return res.status(409).json({ success: false, message: `"${normalizedTitle}" naam ka group pehle se bana hua hai` });
        }
        const project = await InternProject.create({
            title: normalizedTitle,
            description: description || '',
            counts: counts || {},
            categories,
            links: links || {},
            details: details || {}
        });
        res.status(201).json({ success: true, data: project });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
});

// Update intern project
router.put('/:id', async (req, res) => {
    try {
        const updates = {};
        if (req.body.title !== undefined) updates.title = String(req.body.title).trim();
        if (req.body.description !== undefined) updates.description = req.body.description;
        if (req.body.counts !== undefined) updates.counts = req.body.counts;
        if (req.body.categories !== undefined) updates.categories = req.body.categories;
        if (req.body.links !== undefined) updates.links = req.body.links;
        if (req.body.details !== undefined) updates.details = req.body.details;

        if (updates.title !== undefined && !updates.title) {
            return res.status(400).json({ success: false, message: 'Title is required' });
        }
        if (updates.title !== undefined) {
            const escapedTitle = updates.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const existing = await InternProject.findOne({
                _id: { $ne: req.params.id },
                title: { $regex: `^${escapedTitle}$`, $options: 'i' }
            });
            if (existing) {
                return res.status(409).json({ success: false, message: `"${updates.title}" naam ka group pehle se bana hua hai` });
            }
        }
        if (updates.categories !== undefined && !Array.isArray(updates.categories)) {
            return res.status(400).json({ success: false, message: 'Categories must be a list' });
        }

        const project = await InternProject.findByIdAndUpdate(req.params.id, { $set: updates }, {
            returnDocument: 'after',
            runValidators: true
        });
        if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
        res.json({ success: true, data: project });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
});

// Delete intern project
router.delete('/:id', async (req, res) => {
    try {
        const project = await InternProject.findByIdAndDelete(req.params.id);
        if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
        res.json({ success: true, message: 'Deleted successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

module.exports = router;
