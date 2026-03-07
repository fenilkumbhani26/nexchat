const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    // Room type — group room or private chat
    roomType: {
        type: String,
        enum: ['group', 'private', 'public'],
        required: true
    },
    // For public/group rooms
    room: {
        type: String,
        default: ''
    },
    // For group messages
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Group',
        default: null
    },
    // For private messages
    participants: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    senderName: {
        type: String,
        required: true
    },
    senderAvatar: {
        type: String,
        default: ''
    },
    text: {
        type: String,
        default: ''
    },
    // File/image
    fileUrl: {
        type: String,
        default: ''
    },
    fileType: {
        type: String,
        enum: ['image', 'file', ''],
        default: ''
    },
    fileName: {
        type: String,
        default: ''
    },
    // Reply
    replyTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message',
        default: null
    },
    replyToText: {
        type: String,
        default: ''
    },
    replyToSender: {
        type: String,
        default: ''
    },
    // Reactions
    reactions: [{
        emoji: String,
        users: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }]
    }],
    isDeleted: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

// Index for fast search
messageSchema.index({ room: 1, createdAt: -1 });
messageSchema.index({ participants: 1, createdAt: -1 });
messageSchema.index({ text: 'text' });

module.exports = mongoose.model('Message', messageSchema);