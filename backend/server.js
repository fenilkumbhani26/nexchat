const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const { validateEnv } = require('./config/env');
validateEnv();

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const groupRoutes = require('./routes/groups');
const messageRoutes = require('./routes/messages');
const Message = require('./models/Message');
const User = require('./models/User');

const app = express();
const server = http.createServer(app);

const isProd = process.env.NODE_ENV === 'production';
const clientUrl = process.env.CLIENT_URL || (isProd ? '' : 'http://localhost:5173');

if (isProd) app.set('trust proxy', 1); // For rate limiting behind reverse proxy

const io = new Server(server, {
    cors: { origin: clientUrl || true, methods: ['GET', 'POST'] }
});

// Security middleware
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

app.use(helmet({ contentSecurityPolicy: false })); // CSP can block inline scripts; disable for SPA
app.use(cors({ origin: clientUrl || true, credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, "public")));

// Rate limiting
app.use('/api/auth', rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many attempts, try again later' }
}));
app.use('/api/', rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many requests' }
}));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/messages', messageRoutes);
app.get('/api', (req, res) => res.json({ message: 'Nexchat API', version: '1.0' }));
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public/index.html"));
});

// Serve frontend in production
if (isProd) {
    app.use((req, res, next) => {
        if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    });
}

// Global error handler
app.use((err, req, res, next) => {
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'File too large (max 10MB)' });
    }
    if (err.message === 'File type not allowed') {
        return res.status(400).json({ message: err.message });
    }
    console.error(err);
    res.status(500).json({ message: isProd ? 'Server error' : err.message });
});

// ── Socket.io ──────────────────────────────────────────
const onlineUsers = new Map(); // socketId -> { userId, username, avatar }

io.on('connection', (socket) => {

    // User comes online
    socket.on('user_join', async ({ userId, username, avatar }) => {
        // Remove existing entry for same userId (multiple tabs fix)
        for (const [sid, data] of onlineUsers.entries()) {
            if (data.userId === userId) {
                onlineUsers.delete(sid);
            }
        }

        onlineUsers.set(socket.id, { userId, username, avatar });
        await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() });

        // Send unique users only
        const uniqueUsers = [];
        const seen = new Set();
        for (const u of onlineUsers.values()) {
            if (!seen.has(u.userId)) {
                seen.add(u.userId);
                uniqueUsers.push(u);
            }
        }
        io.emit('online_users', uniqueUsers);
    });

    // ── Public / Group Room ──────────────────────────────
    // Track which rooms each socket has already joined
    const socketRooms = new Map(); // socketId -> Set of rooms

    socket.on('join_room', async ({ room, username }) => {
        // Check if already in this room — don't broadcast join again
        if (!socketRooms.has(socket.id)) {
            socketRooms.set(socket.id, new Set());
        }

        const alreadyJoined = socketRooms.get(socket.id).has(room);
        socket.join(room);
        socketRooms.get(socket.id).add(room);

        // Load message history (group rooms use groupId, others use room)
        const query = room.startsWith('group_')
            ? { groupId: room.replace('group_', ''), isDeleted: false }
            : { room, isDeleted: false };
        const messages = await Message.find(query)
            .sort({ createdAt: -1 }).limit(50).lean();
        socket.emit('message_history', messages.reverse());

        // Only broadcast "joined" if truly first time joining this room
        if (!alreadyJoined) {
            socket.to(room).emit('user_joined', {
                message: `${username} joined`,
                timestamp: new Date()
            });
        }
    });

    // ── Private Chat ─────────────────────────────────────
    socket.on('join_private', ({ myId, otherId }) => {
        const privateRoom = [myId, otherId].sort().join('_');
        socket.join(privateRoom);
    });

    // ── Send Message ─────────────────────────────────────
    socket.on('send_message', async (data) => {
        try {
            const {
                roomType, room, groupId, participants,
                text, sender, senderName, senderAvatar,
                fileUrl, fileType, fileName,
                replyTo, replyToText, replyToSender
            } = data;

            const msgData = {
                roomType, sender, senderName, senderAvatar,
                text: text || '',
                fileUrl: fileUrl || '',
                fileType: fileType || '',
                fileName: fileName || '',
                replyTo: replyTo || null,
                replyToText: replyToText || '',
                replyToSender: replyToSender || ''
            };

            if (roomType === 'public') msgData.room = room;
            if (roomType === 'group') msgData.groupId = groupId;
            if (roomType === 'private') {
                msgData.participants = participants;
                msgData.room = [...participants].sort().join('_');
            }

            const message = await Message.create(msgData);

            const targetRoom = roomType === 'private'
                ? [...participants].sort().join('_')
                : (roomType === 'group' ? `group_${groupId}` : room);

            io.to(targetRoom).emit('receive_message', message);
        } catch (err) {
            console.error('Message error:', err);
        }
    });

    // ── Reaction ─────────────────────────────────────────
    socket.on('add_reaction', async ({ messageId, emoji, userId, room }) => {
        try {
            const message = await Message.findById(messageId);
            if (!message) return;

            const existing = message.reactions.find(r => r.emoji === emoji);
            if (existing) {
                const userIndex = existing.users.indexOf(userId);
                if (userIndex > -1) existing.users.splice(userIndex, 1);
                else existing.users.push(userId);
                if (existing.users.length === 0) {
                    message.reactions = message.reactions.filter(r => r.emoji !== emoji);
                }
            } else {
                message.reactions.push({ emoji, users: [userId] });
            }

            await message.save();
            io.to(room).emit('reaction_updated', {
                messageId, reactions: message.reactions
            });
        } catch (err) {
            console.error('Reaction error:', err);
        }
    });

    // ── Delete Message ────────────────────────────────────
    socket.on('delete_message', async ({ messageId, room, userId }) => {
        try {
            const message = await Message.findById(messageId);
            if (!message || message.sender.toString() !== userId) return;
            message.isDeleted = true;
            message.text = 'This message was deleted';
            await message.save();
            io.to(room).emit('message_deleted', { messageId });
        } catch (err) {
            console.error('Delete error:', err);
        }
    });

    // ── Typing ────────────────────────────────────────────
    socket.on('typing', ({ room, username }) => {
        // Only emit to users IN that specific room
        socket.to(room).emit('user_typing', { username, room });
    });

    socket.on('stop_typing', ({ room }) => {
        socket.to(room).emit('user_stop_typing', { room });
    });

    // ── Disconnect ────────────────────────────────────────
    socket.on('disconnect', async () => {
        // Cleanup room tracking
        socketRooms.delete(socket.id);

        const userData = onlineUsers.get(socket.id);
        if (userData) {
            onlineUsers.delete(socket.id);

            // Check if same user still connected from another tab
            const stillConnected = Array.from(onlineUsers.values())
                .some(u => u.userId === userData.userId);

            if (!stillConnected) {
                await User.findByIdAndUpdate(userData.userId, {
                    isOnline: false, lastSeen: new Date()
                });
            }

            // Send unique users only
            const uniqueUsers = [];
            const seen = new Set();
            for (const u of onlineUsers.values()) {
                if (!seen.has(u.userId)) {
                    seen.add(u.userId);
                    uniqueUsers.push(u);
                }
            }
            io.emit('online_users', uniqueUsers);
        }
    });
});

// ── Start Server ──────────────────────────────────────
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log('MongoDB connected!');
        server.listen(process.env.PORT || 5000, '0.0.0.0', () => {
            console.log(`Server running on port ${process.env.PORT || 5000}`);
        });
    })
    .catch(err => console.log('DB Error:', err));