const mongoose = require('mongoose');

const successStoryLikeSchema = new mongoose.Schema({
    story: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'SuccessStory',
        required: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, {
    timestamps: true
});

// Enforces one like per user per story at the database level
successStoryLikeSchema.index({ story: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('SuccessStoryLike', successStoryLikeSchema);
