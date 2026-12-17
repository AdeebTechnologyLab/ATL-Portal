const express = require('express');
const multer = require('multer');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const SuccessStory = require('../models/SuccessStory');
const SuccessStoryLike = require('../models/SuccessStoryLike');
const {
    uploadSuccessStoryImage,
    deleteSuccessStoryImage
} = require('../utils/successStoryDrive');

// Featured images are buffered in memory and pushed to Google Drive
// (same memoryStorage pattern as routes/googleDrive.js)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!file.mimetype || !file.mimetype.startsWith('image/')) {
            return cb(new Error('Only image files are allowed'));
        }
        cb(null, true);
    }
});

const uploadStoryImage = (req, res, next) => {
    upload.single('image')(req, res, (err) => {
        if (err) {
            return res.status(400).json({ success: false, message: err.message || 'Image upload failed' });
        }
        next();
    });
};

// Map Drive helper errors to HTTP responses (returns true if handled)
const sendDriveError = (res, error) => {
    if (error?.code === 'DRIVE_NOT_CONNECTED') {
        res.status(409).json({ success: false, message: error.message });
        return true;
    }
    if (error?.code === 'DRIVE_NOT_CONFIGURED') {
        res.status(503).json({ success: false, message: error.message });
        return true;
    }
    return false;
};

// Attach total like count + "did I like this" to an array of stories
const withLikeMeta = async (stories, userId) => {
    const ids = stories.map(s => s._id);
    if (!ids.length) return [];

    const [counts, mine] = await Promise.all([
        SuccessStoryLike.aggregate([
            { $match: { story: { $in: ids } } },
            { $group: { _id: '$story', count: { $sum: 1 } } }
        ]),
        userId
            ? SuccessStoryLike.find({ story: { $in: ids }, user: userId }).select('story').lean()
            : Promise.resolve([])
    ]);

    const countMap = new Map(counts.map(c => [String(c._id), c.count]));
    const likedSet = new Set(mine.map(l => String(l.story)));

    return stories.map(s => {
        const obj = typeof s.toObject === 'function' ? s.toObject() : { ...s };
        obj.likesCount = countMap.get(String(s._id)) || 0;
        obj.likedByMe = likedSet.has(String(s._id));
        return obj;
    });
};

const toBoolean = (value, fallback) => {
    if (value === undefined || value === null || value === '') return fallback;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return fallback;
};

// @route   GET /api/success-stories
// @desc    Get published success stories (all portals share this single source)
// @access  Private (All authenticated roles)
router.get('/', protect, async (req, res) => {
    try {
        const stories = await SuccessStory.find({ isPublished: true })
            .sort({ postDate: -1, createdAt: -1 })
            .populate('createdBy', 'name role')
            .lean();

        const data = await withLikeMeta(stories, req.user.id);
        res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// @route   GET /api/success-stories/admin
// @desc    Get every success story (published + drafts) with like counts
// @access  Private (Admin only)
router.get('/admin', protect, authorize('admin'), async (req, res) => {
    try {
        const stories = await SuccessStory.find()
            .sort({ postDate: -1, createdAt: -1 })
            .populate('createdBy', 'name role')
            .lean();

        const data = await withLikeMeta(stories, req.user.id);
        res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// @route   GET /api/success-stories/:id
// @desc    Get a single success story
// @access  Private (published stories for everyone, drafts for admin)
router.get('/:id', protect, async (req, res) => {
    try {
        const story = await SuccessStory.findById(req.params.id)
            .populate('createdBy', 'name role')
            .lean();

        if (!story) {
            return res.status(404).json({ success: false, message: 'Success story not found' });
        }
        if (!story.isPublished && req.user.role !== 'admin') {
            return res.status(404).json({ success: false, message: 'Success story not found' });
        }

        const [data] = await withLikeMeta([story], req.user.id);
        res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// @route   POST /api/success-stories
// @desc    Create a success story (featured image uploaded to Google Drive)
// @access  Private (Admin only)
router.post('/', protect, authorize('admin'), uploadStoryImage, async (req, res) => {
    try {
        const { title, shortDescription, fullDescription } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({ success: false, message: 'Title is required' });
        }
        if (!shortDescription || !shortDescription.trim()) {
            return res.status(400).json({ success: false, message: 'Short description is required' });
        }
        if (!fullDescription || !fullDescription.trim()) {
            return res.status(400).json({ success: false, message: 'Full description is required' });
        }
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Featured image is required' });
        }

        let uploaded;
        try {
            uploaded = await uploadSuccessStoryImage({
                buffer: req.file.buffer,
                filename: req.file.originalname,
                mimeType: req.file.mimetype,
                userId: req.user.id
            });
        } catch (err) {
            if (sendDriveError(res, err)) return;
            console.error('Google Drive upload failed:', err);
            return res.status(500).json({ success: false, message: 'Failed to upload image to Google Drive' });
        }

        const story = await SuccessStory.create({
            title: title.trim(),
            shortDescription: shortDescription.trim(),
            fullDescription,
            image: uploaded.url,
            imageFileId: uploaded.fileId,
            postDate: new Date(),
            isPublished: toBoolean(req.body.isPublished, true),
            createdBy: req.user.id
        });

        res.status(201).json({ success: true, data: story });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// @route   PUT /api/success-stories/:id
// @desc    Update a success story (replace image by uploading a new file)
// @access  Private (Admin only)
router.put('/:id', protect, authorize('admin'), uploadStoryImage, async (req, res) => {
    let newUpload = null;
    try {
        const story = await SuccessStory.findById(req.params.id);
        if (!story) {
            return res.status(404).json({ success: false, message: 'Success story not found' });
        }

        const bodyData = { ...req.body };
        delete bodyData.createdBy;
        delete bodyData.image;
        delete bodyData.imageFileId;

        // Image handling: new upload wins, otherwise keep whatever the form sent
        // (existingImage is always sent by the admin form — empty string removes it)
        const hasExistingField = 'existingImage' in bodyData;
        const existingImage = bodyData.existingImage;
        delete bodyData.existingImage;

        if (req.file) {
            try {
                newUpload = await uploadSuccessStoryImage({
                    buffer: req.file.buffer,
                    filename: req.file.originalname,
                    mimeType: req.file.mimetype,
                    userId: req.user.id
                });
            } catch (err) {
                if (sendDriveError(res, err)) return;
                console.error('Google Drive upload failed:', err);
                return res.status(500).json({ success: false, message: 'Failed to upload image to Google Drive' });
            }
            bodyData.image = newUpload.url;
            bodyData.imageFileId = newUpload.fileId;
        } else if (hasExistingField) {
            // Admin removed the image (empty) or kept the current URL
            bodyData.image = existingImage || '';
            if (!existingImage) bodyData.imageFileId = '';
        }

        if (bodyData.title !== undefined && !String(bodyData.title).trim()) {
            return res.status(400).json({ success: false, message: 'Title is required' });
        }
        if (bodyData.shortDescription !== undefined && !String(bodyData.shortDescription).trim()) {
            return res.status(400).json({ success: false, message: 'Short description is required' });
        }
        if (bodyData.fullDescription !== undefined && !String(bodyData.fullDescription).trim()) {
            return res.status(400).json({ success: false, message: 'Full description is required' });
        }
        if (bodyData.isPublished !== undefined) {
            bodyData.isPublished = toBoolean(bodyData.isPublished, story.isPublished);
        }

        const updated = await SuccessStory.findByIdAndUpdate(req.params.id, bodyData, {
            returnDocument: 'after',
            runValidators: true
        });

        // Clean up the replaced / removed Drive image after the DB update succeeded
        const oldFileId = story.imageFileId;
        const removedOldImage = newUpload
            ? oldFileId && oldFileId !== newUpload.fileId
            : hasExistingField && !existingImage && oldFileId;
        if (removedOldImage) {
            await deleteSuccessStoryImage(oldFileId, req.user.id);
        }

        res.json({ success: true, data: updated });
    } catch (error) {
        // Don't leak a freshly uploaded file if the update failed
        if (newUpload?.fileId) await deleteSuccessStoryImage(newUpload.fileId, req.user.id);
        res.status(500).json({ success: false, message: error.message });
    }
});

// @route   DELETE /api/success-stories/:id
// @desc    Delete a success story, its likes and its Drive image
// @access  Private (Admin only)
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
    try {
        const story = await SuccessStory.findById(req.params.id);
        if (!story) {
            return res.status(404).json({ success: false, message: 'Success story not found' });
        }

        await SuccessStoryLike.deleteMany({ story: story._id });
        await story.deleteOne();

        if (story.imageFileId) {
            await deleteSuccessStoryImage(story.imageFileId, req.user.id);
        }

        res.json({ success: true, message: 'Success story deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// @route   POST /api/success-stories/:id/publish
// @desc    Publish / unpublish a success story
// @access  Private (Admin only)
router.post('/:id/publish', protect, authorize('admin'), async (req, res) => {
    try {
        const story = await SuccessStory.findById(req.params.id);
        if (!story) {
            return res.status(404).json({ success: false, message: 'Success story not found' });
        }

        story.isPublished = toBoolean(req.body.isPublished, !story.isPublished);
        await story.save();

        res.json({ success: true, data: story });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// @route   POST /api/success-stories/:id/like
// @desc    Like / unlike a success story (one like per user, stored in DB)
// @access  Private (All authenticated roles)
router.post('/:id/like', protect, async (req, res) => {
    try {
        const story = await SuccessStory.findById(req.params.id);
        if (!story || (!story.isPublished && req.user.role !== 'admin')) {
            return res.status(404).json({ success: false, message: 'Success story not found' });
        }

        const existing = await SuccessStoryLike.findOne({ story: story._id, user: req.user.id });
        let liked;

        if (existing) {
            await existing.deleteOne();
            liked = false;
        } else {
            try {
                await SuccessStoryLike.create({ story: story._id, user: req.user.id });
                liked = true;
            } catch (err) {
                // Duplicate key = a concurrent request already liked it
                if (err.code !== 11000) throw err;
                liked = true;
            }
        }

        const likesCount = await SuccessStoryLike.countDocuments({ story: story._id });
        res.json({ success: true, data: { liked, likesCount } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
