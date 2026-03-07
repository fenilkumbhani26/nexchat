const express = require('express');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');
const multer = require('multer');
const router = express.Router();

// Multer — memory storage
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) cb(null, true);
        else cb(new Error('Only images allowed'), false);
    }
});

// Get all users (for private chat search)
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { search } = req.query;
        const query = search
            ? { username: { $regex: search, $options: 'i' }, _id: { $ne: req.user.userId } }
            : { _id: { $ne: req.user.userId } };

        const users = await User.find(query)
            .select('username avatar isOnline lastSeen bio')
            .limit(20);
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Get user profile
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.params.id)
            .select('username avatar isOnline lastSeen bio createdAt');
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Update profile
router.put('/profile/update', authMiddleware, async (req, res) => {
    try {
        const { username, bio } = req.body;
        const update = {};
        if (username) update.username = username;
        if (bio !== undefined) update.bio = bio;

        const user = await User.findByIdAndUpdate(
            req.user.userId,
            update,
            { new: true, runValidators: true }
        ).select('-password');

        res.json(user);
    } catch (err) {
        if (err.code === 11000) {
            return res.status(400).json({ message: 'Username already taken' });
        }
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;