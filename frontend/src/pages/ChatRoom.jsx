import { useEffect, useRef, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import useChatStore from '../store/chatStore';
import socket from '../socket';
import api from '../api';
import Sidebar from '../components/Sidebar';
import MessageBubble from '../components/MessageBubble';
import ChatInput from '../components/ChatInput';
import WelcomeScreen from '../components/WelcomeScreen';
import { useNotification } from '../hooks/useNotification';
import { format, isToday, isYesterday } from 'date-fns';

export default function ChatRoom() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const {
        activeRoom, activeRoomType, activePeer, activeGroup,
        messages, setMessages, addMessage,
        updateReaction, markDeleted,
        onlineUsers, setOnlineUsers,
        showSearch, toggleSearch,
        searchQuery, setSearchQuery,
        searchResults, setSearchResults,
        showProfile, setShowProfile,
        incrementUnread,
    } = useChatStore();

    const { playSound, showBrowserNotification, requestPermission } = useNotification();
    const [typingUser, setTypingUser] = useState('');
    const [isConnected, setIsConnected] = useState(false);
    const messagesEndRef = useRef(null);
    const hasActiveRoom = activeRoom && activeRoomType;

    const getRoomKey = () => {
        if (activeRoomType === 'private' && activePeer)
            return [user.id, activePeer._id].sort().join('_');
        if (activeRoomType === 'group' && activeGroup)
            return `group_${activeGroup._id}`;
        return activeRoom;
    };
    const roomKey = getRoomKey();

    // Request notification permission on mount
    useEffect(() => {
        requestPermission();
    }, []);

    // Connect socket
    useEffect(() => {
        if (!socket.connected) socket.connect();

        socket.on('connect', () => setIsConnected(true));
        socket.on('disconnect', () => setIsConnected(false));

        // Auto redirect on auth error
        socket.on('connect_error', (err) => {
            if (err.message === 'unauthorized') {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/login';
            }
        });

        socket.emit('user_join', {
            userId: user.id,
            username: user.username,
            avatar: user.avatar || '',
        });

        socket.on('online_users', setOnlineUsers);

        return () => {
            socket.off('connect');
            socket.off('disconnect');
            socket.off('online_users');
        };
    }, [user]);

    // Join room on change
    useEffect(() => {
        if (!activeRoom || !activeRoomType) return;

        if (activeRoomType === 'public') {
            socket.emit('join_room', { room: activeRoom, username: user.username });
        } else if (activeRoomType === 'private' && activePeer) {
            socket.emit('join_private', { myId: user.id, otherId: activePeer._id });
            api.get(`/api/messages/private/${activePeer._id}`)
                .then(res => setMessages(roomKey, res.data))
                .catch(() => { });
        } else if (activeRoomType === 'group' && activeGroup) {
            socket.emit('join_room', {
                room: `group_${activeGroup._id}`,
                username: user.username,
            });
        }

        socket.on('message_history', msgs => setMessages(roomKey, msgs));

        socket.on('receive_message', msg => {
            addMessage(roomKey, msg);
            // Notification if message from someone else
            if (msg.senderName !== user.username) {
                playSound();
                showBrowserNotification(
                    msg.senderName,
                    msg.text || (msg.fileType === 'image' ? '📷 Image' : '📎 File')
                );
                // Increment unread for inactive rooms
                if (document.hidden) {
                    incrementUnread(roomKey);
                }
            }
        });

        socket.on('user_joined', data =>
            addMessage(roomKey, { system: true, text: data.message })
        );
        socket.on('reaction_updated', ({ messageId, reactions }) =>
            updateReaction(roomKey, messageId, reactions)
        );
        socket.on('message_deleted', ({ messageId }) =>
            markDeleted(roomKey, messageId)
        );
        socket.on('user_typing', ({ username, room }) => {
            // Only show typing if it's for the current active room
            if (room === roomKey) setTypingUser(username);
        });
        socket.on('user_stop_typing', ({ room }) => {
            if (room === roomKey) setTypingUser('');
        });

        return () => {
            socket.off('message_history');
            socket.off('receive_message');
            socket.off('user_joined');
            socket.off('reaction_updated');
            socket.off('message_deleted');
            socket.off('user_typing');
            socket.off('user_stop_typing');
        };
    }, [activeRoom, activeRoomType, activePeer, activeGroup]);

    // Scroll to bottom
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages[roomKey]]);

    // Search
    const handleSearch = async () => {
        if (!searchQuery.trim()) return;
        try {
            const res = await api.get('/api/messages/search', {
                params: { q: searchQuery, room: roomKey }
            });
            setSearchResults(res.data);
        } catch { }
    };

    // Group messages by date
    const groupMessagesByDate = (msgs) => {
        if (!msgs) return [];
        const groups = [];
        let currentDate = null;
        msgs.forEach(msg => {
            if (!msg.system && msg.createdAt) {
                const msgDate = new Date(msg.createdAt).toDateString();
                if (msgDate !== currentDate) {
                    currentDate = msgDate;
                    const date = new Date(msg.createdAt);
                    const label = isToday(date) ? 'Today'
                        : isYesterday(date) ? 'Yesterday'
                            : format(date, 'MMMM d, yyyy');
                    groups.push({ type: 'date', label });
                }
            }
            groups.push(msg);
        });
        return groups;
    };

    const roomTitle = activeRoomType === 'private'
        ? activePeer?.username
        : activeRoomType === 'group'
            ? activeGroup?.name
            : `# ${activeRoom}`;

    const roomSubtitle = activeRoomType === 'private'
        ? (activePeer?.isOnline ? '🟢 Online' : '⚫ Offline')
        : activeRoomType === 'group'
            ? `${activeGroup?.members?.length || 0} members`
            : `${onlineUsers.length} online`;

    const grouped = groupMessagesByDate(messages[roomKey]);

    return (
        <div className="h-screen flex bg-gray-900 overflow-hidden">
            <Toaster position="top-right" toastOptions={{
                style: { background: '#1f2937', color: '#fff', border: '1px solid #374151' }
            }} />

            {/* Sidebar */}
            <Sidebar />

            {/* Main Area */}
            <div className="flex-1 flex flex-col min-w-0">

                {/* Show welcome if no room selected */}
                {!hasActiveRoom ? (
                    <WelcomeScreen username={user.username} />
                ) : (
                    <>
                        {/* Header */}
                        <div className="bg-gray-800 border-b border-gray-700 px-6 py-3 flex items-center justify-between flex-shrink-0">
                            <div className="flex items-center gap-3">
                                {activeRoomType === 'private' && activePeer && (
                                    <div className="relative">
                                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gray-600 to-gray-700 flex items-center justify-center text-white text-sm font-bold shadow">
                                            {activePeer.username[0].toUpperCase()}
                                        </div>
                                        <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-gray-800 ${activePeer.isOnline ? 'bg-green-400' : 'bg-gray-600'
                                            }`}></span>
                                    </div>
                                )}
                                {activeRoomType === 'group' && (
                                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center text-white text-sm font-bold shadow">
                                        {activeGroup?.name?.[0]?.toUpperCase()}
                                    </div>
                                )}
                                <div>
                                    <h2 className="text-white font-bold leading-tight">{roomTitle}</h2>
                                    <p className="text-gray-400 text-xs">{roomSubtitle}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                {/* Connection status */}
                                <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs ${isConnected ? 'text-green-400' : 'text-red-400'
                                    }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'
                                        }`}></span>
                                    {isConnected ? 'Connected' : 'Reconnecting...'}
                                </div>
                                {/* Search */}
                                <button onClick={toggleSearch}
                                    className={`p-2 rounded-lg transition text-sm ${showSearch
                                        ? 'bg-blue-600 text-white'
                                        : 'text-gray-400 hover:text-white hover:bg-gray-700'
                                        }`}
                                    title="Search messages"
                                >
                                    🔍
                                </button>
                            </div>
                        </div>

                        {/* Search Bar */}
                        {showSearch && (
                            <div className="bg-gray-800 border-b border-gray-700 px-6 py-3 flex gap-2 flex-shrink-0">
                                <input
                                    type="text"
                                    placeholder="Search messages in this room..."
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleSearch()}
                                    className="flex-1 bg-gray-700 text-white rounded-xl px-4 py-2 text-sm outline-none placeholder-gray-500 border border-gray-600 focus:border-blue-500"
                                />
                                <button onClick={handleSearch}
                                    className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm hover:bg-blue-700 transition font-medium">
                                    Search
                                </button>
                            </div>
                        )}

                        {/* Search Results */}
                        {showSearch && searchResults.length > 0 && (
                            <div className="bg-gray-800 border-b border-gray-700 px-6 py-3 max-h-48 overflow-y-auto flex-shrink-0">
                                <p className="text-gray-500 text-xs mb-2 font-semibold">
                                    {searchResults.length} result{searchResults.length !== 1 ? 's' : ''}
                                </p>
                                {searchResults.map(msg => (
                                    <div key={msg._id} className="py-2 border-b border-gray-700 last:border-0">
                                        <p className="text-blue-400 text-xs font-semibold">{msg.senderName}</p>
                                        <p className="text-gray-300 text-sm mt-0.5">{msg.text}</p>
                                        <p className="text-gray-600 text-xs mt-0.5">
                                            {msg.createdAt ? format(new Date(msg.createdAt), 'MMM d, hh:mm a') : ''}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-1 scrollbar-hide">

                            {/* Empty state */}
                            {(!messages[roomKey] || messages[roomKey].length === 0) && (
                                <div className="flex flex-col items-center justify-center h-full text-center">
                                    <div className="text-5xl mb-4">
                                        {activeRoomType === 'private' ? '👤' : activeRoomType === 'group' ? '👥' : '💬'}
                                    </div>
                                    <p className="text-white font-semibold text-lg">
                                        {activeRoomType === 'private'
                                            ? `Start chatting with ${activePeer?.username}`
                                            : activeRoomType === 'group'
                                                ? `Welcome to ${activeGroup?.name}`
                                                : `Welcome to #${activeRoom}`
                                        }
                                    </p>
                                    <p className="text-gray-500 text-sm mt-2">
                                        Be the first to send a message!
                                    </p>
                                </div>
                            )}

                            {/* Messages with date separators */}
                            {grouped.map((item, i) => {
                                if (item.type === 'date') return (
                                    <div key={`date-${i}`} className="flex items-center gap-3 py-3">
                                        <div className="flex-1 h-px bg-gray-800"></div>
                                        <span className="text-gray-600 text-xs font-medium px-2">{item.label}</span>
                                        <div className="flex-1 h-px bg-gray-800"></div>
                                    </div>
                                );
                                return <MessageBubble key={item._id || i} msg={item} roomKey={roomKey} />;
                            })}

                            <div ref={messagesEndRef} />
                        </div>

                        {/* Typing indicator — ABOVE input, OUTSIDE messages */}
                        {typingUser && (
                            <div className="px-6 py-2 bg-gray-900 flex items-center gap-2 border-t border-gray-800">
                                <div className="flex gap-1 items-center">
                                    {[0, 150, 300].map(delay => (
                                        <span key={delay}
                                            className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce"
                                            style={{ animationDelay: `${delay}ms` }}
                                        ></span>
                                    ))}
                                </div>
                                <span className="text-xs text-gray-400">
                                    <span className="text-blue-400 font-medium">{typingUser}</span> is typing...
                                </span>
                            </div>
                        )}

                        {/* Input */}
                        <ChatInput roomKey={roomKey} roomType={activeRoomType} />
                    </>
                )}
            </div>

            {/* Profile Modal */}
            {showProfile && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4"
                    onClick={() => setShowProfile(null)}>
                    <div className="bg-gray-800 rounded-2xl p-6 w-80 text-center shadow-2xl border border-gray-700"
                        onClick={e => e.stopPropagation()}>
                        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center mx-auto mb-4 text-3xl font-bold text-white shadow-xl">
                            {showProfile.avatar
                                ? <img src={showProfile.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                                : showProfile.username?.[0]?.toUpperCase()
                            }
                        </div>
                        <h3 className="text-white font-bold text-xl">{showProfile.username}</h3>
                        {showProfile.email && (
                            <p className="text-gray-400 text-sm mt-1">{showProfile.email}</p>
                        )}
                        {showProfile.bio && (
                            <p className="text-gray-300 text-sm mt-3 bg-gray-700 rounded-xl p-3">{showProfile.bio}</p>
                        )}
                        <div className="flex items-center justify-center gap-2 mt-4">
                            <span className={`w-2 h-2 rounded-full ${showProfile.isOnline ? 'bg-green-400' : 'bg-gray-600'}`}></span>
                            <span className="text-gray-400 text-sm">
                                {showProfile.isOnline ? 'Currently Online' : 'Offline'}
                            </span>
                        </div>
                        <button onClick={() => setShowProfile(null)}
                            className="mt-5 w-full bg-gray-700 hover:bg-gray-600 text-white py-2.5 rounded-xl text-sm transition font-medium">
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}