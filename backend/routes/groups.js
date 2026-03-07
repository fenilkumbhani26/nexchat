const express = require('express');
const Group = require('../models/Group');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// Create group
router.post('/create', authMiddleware, async (req, res) => {
    try {
        const { name, description, isPublic, memberIds } = req.body;

        const members = [
            { user: req.user.userId, role: 'admin' },
            ...(memberIds || []).map(id => ({ user: id, role: 'member' }))
        ];

        const group = await Group.create({
            name,
            description,
            createdBy: req.user.userId,
            members,
            isPublic: isPublic !== false
        });

        await group.populate('members.user', 'username avatar');
        res.status(201).json(group);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Get my groups
router.get('/my', authMiddleware, async (req, res) => {
    try {
        const groups = await Group.find({
            'members.user': req.user.userId
        }).populate('members.user', 'username avatar isOnline');
        res.json(groups);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Get public groups
// Get public groups (exclude groups user is already member of)
router.get('/public', authMiddleware, async (req, res) => {
    try {
        const groups = await Group.find({
            isPublic: true,
            'members.user': { $ne: req.user.userId }
        })
            .populate('createdBy', 'username')
            .populate('members.user', 'username')
            .limit(20);
        res.json(groups);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Join group
router.post('/:id/join', authMiddleware, async (req, res) => {
    try {
        const group = await Group.findById(req.params.id);
        if (!group) return res.status(404).json({ message: 'Group not found' });

        // Private group — cannot join without invite
        if (!group.isPublic) {
            return res.status(403).json({ message: 'This is a private group' });
        }

        const isMember = group.members.some(
            m => m.user.toString() === req.user.userId
        );
        if (isMember) return res.status(400).json({ message: 'Already a member' });

        group.members.push({ user: req.user.userId, role: 'member' });
        await group.save();
        res.json({ message: 'Joined successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Leave group
router.post('/:id/leave', authMiddleware, async (req, res) => {
    try {
        await Group.findByIdAndUpdate(req.params.id, {
            $pull: { members: { user: req.user.userId } }
        });
        res.json({ message: 'Left group' });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;