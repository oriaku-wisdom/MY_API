const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true
    },
    price: {
        type: Number,
        required: true
    },
    isNegotiable: {
        type: Boolean,
        default: false
    },
    category: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Categories',
        required: true
    },
    phone: {
        type: String,
        required: true,
        trim: true
    },
    images: [{
        imageUrl: {
            type: String,
            required: true
        },
        imageId: {
            type: String
        }
    }],
    location: {
        state: {
            type: String,
            required: true
        },
        city: {
            type: String,
            required: true
        }
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Users',
        required: true
    },
    status: {
        type: String,
        enum: ['Pending', 'Active', 'Expired'],
        default: 'Active'
    },
    expiresAt: {
        type: Date,
        default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 
    }
}, {
    timestamps: true
});

const postModel = mongoose.model('Posts', postSchema);

module.exports = postModel;
