const mongoose = require('mongoose');

const successStorySchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Success story title is required'],
        trim: true,
        maxlength: [200, 'Title cannot exceed 200 characters']
    },
    shortDescription: {
        type: String,
        required: [true, 'Short description is required'],
        trim: true,
        maxlength: [500, 'Short description cannot exceed 500 characters']
    },
    fullDescription: {
        type: String,
        required: [true, 'Full description is required']
    },
    image: {
        type: String,
        default: ''
    },
    // Google Drive file id of the featured image (used for cleanup)
    imageFileId: {
        type: String,
        default: ''
    },
    postDate: {
        type: Date,
        default: Date.now
    },
    isPublished: {
        type: Boolean,
        default: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, {
    timestamps: true
});

// Total likes are always calculated from SuccessStoryLike records
successStorySchema.index({ isPublished: 1, postDate: -1 });
successStorySchema.index({ createdBy: 1 });

module.exports = mongoose.model('SuccessStory', successStorySchema);
