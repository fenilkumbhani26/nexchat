const express = require('express');
const Group = require('../models/Group');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// Create group
router.post('/create', authMiddleware, async (req, res) => {
    try {
        const { name, description, memberIds, isPublic } = req.body;

        const members = [
            { user: req.user.userId, role: 'admin' }, // ← createdBy = admin
            ...(memberIds || []).map(id => ({ user: id, role: 'member' }))
        ];

        const group = new Group({ name, description, isPublic, createdBy: req.user.userId, members });
        await group.save();

        // Populate before returning
        await group.populate('members.user', 'username avatar isOnline');
        res.json(group);
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Get my groups
router.get('/my', authMiddleware, async (req, res) => {
    try {
        const groups = await Group.find({ 'members.user': req.user.userId })
            .populate('members.user', 'username avatar isOnline') // ← add this
            .populate('createdBy', 'username');
        res.json(groups);
    } catch {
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
        const group = await Group.findById(req.params.id);
        if (!group) return res.status(404).json({ message: 'Group not found' });
        group.members = group.members.filter(
            m => m.user.toString() !== req.user.userId
        );
        await group.save();
        res.json({ message: 'Left group' });
    } catch {
        res.status(500).json({ message: 'Server error' });
    }
});

// Delete group — admin only
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const group = await Group.findById(req.params.id);
        if (!group) return res.status(404).json({ message: 'Not found' });
        const member = group.members.find(m => m.user.toString() === req.user.userId);
        if (!member || member.role !== 'admin')
            return res.status(403).json({ message: 'Only admin can delete' });
        await Group.findByIdAndDelete(req.params.id);
        res.json({ message: 'Deleted' });
    } catch {
        res.status(500).json({ message: 'Server error' });
    }
});

// Add member — admin only
router.post('/:id/add-member', authMiddleware, async (req, res) => {
    try {
        const group = await Group.findById(req.params.id);
        if (!group) return res.status(404).json({ message: 'Group not found' });
        if (!req.body.userId) return res.status(400).json({ message: 'userId required' });
        const requester = group.members.find(m => m.user.toString() === req.user.userId);
        if (!requester || requester.role !== 'admin')
            return res.status(403).json({ message: 'Admin only' });

        const alreadyMember = group.members.some(m => m.user.toString() === String(req.body.userId));
        if (alreadyMember) return res.status(400).json({ message: 'Already a member' });

        group.members.push({ user: req.body.userId, role: 'member' });
        await group.save();
        await group.populate('members.user', 'username avatar isOnline');
        res.json(group);
    } catch {
        res.status(500).json({ message: 'Server error' });
    }
});

// Remove member — admin only
router.post('/:id/remove-member', authMiddleware, async (req, res) => {
    try {
        const group = await Group.findById(req.params.id);
        if (!group) return res.status(404).json({ message: 'Group not found' });
        if (!req.body.userId) return res.status(400).json({ message: 'userId required' });
        const requester = group.members.find(m => m.user.toString() === req.user.userId);
        if (!requester || requester.role !== 'admin')
            return res.status(403).json({ message: 'Admin only' });

        group.members = group.members.filter(m => m.user.toString() !== String(req.body.userId));
        await group.save();
        await group.populate('members.user', 'username avatar isOnline');
        res.json(group);
    } catch {
        res.status(500).json({ message: 'Server error' });
    }
});

// Update description — admin only
router.put('/:id/description', authMiddleware, async (req, res) => {
    try {
        const group = await Group.findById(req.params.id);
        if (!group) return res.status(404).json({ message: 'Group not found' });
        // Any member can update description
        const isMember = group.members.some(m => m.user.toString() === req.user.userId);
        if (!isMember) return res.status(403).json({ message: 'Not a member' });
        group.description = req.body.description;
        await group.save();
        res.json({ message: 'Updated' });
    } catch {
        res.status(500).json({ message: 'Server error' });
    }
});

// Update group icon — admin only
router.put('/:id/icon', authMiddleware, async (req, res) => {
    try {
        const group = await Group.findById(req.params.id);
        if (!group) return res.status(404).json({ message: 'Group not found' });
        // Any member can update avatar (remove admin check)
        const isMember = group.members.some(m => m.user.toString() === req.user.userId);
        if (!isMember) return res.status(403).json({ message: 'Not a member' });
        group.avatar = req.body.iconUrl;
        await group.save();
        res.json({ message: 'Avatar updated' });
    } catch {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;