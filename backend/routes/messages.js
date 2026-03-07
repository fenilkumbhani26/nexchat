const express = require('express');
const Message = require('../models/Message');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// File upload setup — local storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = 'uploads/';
        if (!fs.existsSync(dir)) fs.mkdirSync(dir);
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, unique + path.extname(file.originalname));
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

// Upload file
router.post('/upload', authMiddleware, upload.single('file'), (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
        const fileUrl = `${process.env.SERVER_URL}/uploads/${req.file.filename}`;
        const fileType = req.file.mimetype.startsWith('image/') ? 'image' : 'file';
        res.json({ fileUrl, fileType, fileName: req.file.originalname });
    } catch (err) {
        res.status(500).json({ message: 'Upload failed' });
    }
});

// Search messages in a room
router.get('/search', authMiddleware, async (req, res) => {
    try {
        const { q, room } = req.query;
        if (!q || !room) return res.json([]);
        const query = room.startsWith('group_')
            ? { groupId: room.replace('group_', ''), text: { $regex: q, $options: 'i' }, isDeleted: false }
            : { room, text: { $regex: q, $options: 'i' }, isDeleted: false };
        const messages = await Message.find(query)
            .sort({ createdAt: -1 })
            .limit(20);
        res.json(messages);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Get private chat history
router.get('/private/:userId', authMiddleware, async (req, res) => {
    try {
        const messages = await Message.find({
            roomType: 'private',
            participants: {
                $all: [req.user.userId, req.params.userId]
            },
            isDeleted: false
        })
            .sort({ createdAt: -1 })
            .limit(50);
        res.json(messages.reverse());
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Delete message
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const message = await Message.findById(req.params.id);
        if (!message) return res.status(404).json({ message: 'Not found' });
        if (message.sender.toString() !== req.user.userId) {
            return res.status(403).json({ message: 'Not authorized' });
        }
        message.isDeleted = true;
        message.text = 'This message was deleted';
        await message.save();
        res.json({ message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;