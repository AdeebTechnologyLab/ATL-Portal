const mongoose = require('mongoose');

const internProjectSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Title is required'],
        trim: true
    },
    description: {
        type: String,
        default: '',
        trim: true
    },
    counts: {
        type: Object,
        default: {}
    },
    categories: {
        type: [String],
        default: []
    },
    links: {
        type: Object,
        default: {}
    },
    details: {
        type: Object,
        default: {}
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('InternProject', internProjectSchema);
