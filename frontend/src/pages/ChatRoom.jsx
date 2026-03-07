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
    } = useChatStore();

    const [typingUser, setTypingUser] = useState('');
    const messagesEndRef = useRef(null);

    // Socket room key
    const getRoomKey = () => {
        if (activeRoomType === 'private' && activePeer) {
            return [user.id, activePeer._id].sort().join('_');
        }
        if (activeRoomType === 'group' && activeGroup) return `group_${activeGroup._id}`;
        return activeRoom;
    };

    const roomKey = getRoomKey();

    // Connect socket on mount
    useEffect(() => {
        if (!socket.connected) socket.connect();
        socket.emit('user_join', {
            userId: user.id,
            username: user.username,
            avatar: user.avatar || ''
        });
        socket.on('online_users', setOnlineUsers);
        return () => { socket.off('online_users'); };
    }, [user]);

    // Join room when activeRoom changes
    useEffect(() => {
        if (!socket.connected) return;

        if (activeRoomType === 'public') {
            socket.emit('join_room', { room: activeRoom, username: user.username });
        } else if (activeRoomType === 'private' && activePeer) {
            socket.emit('join_private', { myId: user.id, otherId: activePeer._id });
            // Load private history
            api.get(`/api/messages/private/${activePeer._id}`)
                .then(res => setMessages(roomKey, res.data))
                .catch(() => { });
        } else if (activeRoomType === 'group' && activeGroup) {
            socket.emit('join_room', { room: `group_${activeGroup._id}`, username: user.username });
        }

        socket.on('message_history', msgs => setMessages(roomKey, msgs));
        socket.on('receive_message', msg => addMessage(roomKey, msg));
        socket.on('user_joined', data => addMessage(roomKey, { system: true, text: data.message }));
        socket.on('reaction_updated', ({ messageId, reactions }) => updateReaction(roomKey, messageId, reactions));
        socket.on('message_deleted', ({ messageId }) => markDeleted(roomKey, messageId));
        socket.on('user_typing', ({ username }) => setTypingUser(username));
        socket.on('user_stop_typing', () => setTypingUser(''));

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

    const roomTitle = activeRoomType === 'private'
        ? activePeer?.username
        : activeRoomType === 'group'
            ? activeGroup?.name
            : `# ${activeRoom}`;

    const roomSubtitle = activeRoomType === 'private'
        ? (activePeer?.isOnline ? 'Online' : 'Offline')
        : activeRoomType === 'group'
            ? `${activeGroup?.members?.length || 0} members`
            : `${onlineUsers.length} online`;

    return (
        <div className="h-screen flex bg-gray-900 overflow-hidden">
            <Toaster position="top-right" />

            {/* Sidebar */}
            <Sidebar />

            {/* Main Chat */}
            <div className="flex-1 flex flex-col">

                {/* Header */}
                <div className="bg-gray-800 border-b border-gray-700 px-6 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        {activeRoomType === 'private' && activePeer && (
                            <div className="relative">
                                <div className="w-9 h-9 rounded-full bg-gray-600 flex items-center justify-center text-white text-sm font-bold">
                                    {activePeer.username[0].toUpperCase()}
                                </div>
                                {activePeer.isOnline && (
                                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-gray-800"></span>
                                )}
                            </div>
                        )}
                        <div>
                            <h2 className="text-white font-bold">{roomTitle}</h2>
                            <p className="text-gray-400 text-xs">{roomSubtitle}</p>
                        </div>
                    </div>

                    {/* Search Button */}
                    <button
                        onClick={toggleSearch}
                        className="text-gray-400 hover:text-white transition p-2 rounded-lg hover:bg-gray-700"
                        title="Search messages"
                    >
                        🔍
                    </button>
                </div>

                {/* Search Bar */}
                {showSearch && (
                    <div className="bg-gray-800 border-b border-gray-700 px-6 py-3 flex gap-2">
                        <input
                            type="text"
                            placeholder="Search messages..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleSearch()}
                            className="flex-1 bg-gray-700 text-white rounded-lg px-4 py-2 text-sm outline-none placeholder-gray-500"
                        />
                        <button onClick={handleSearch}
                            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition">
                            Search
                        </button>
                    </div>
                )}

                {/* Search Results */}
                {showSearch && searchResults.length > 0 && (
                    <div className="bg-gray-800 border-b border-gray-700 px-6 py-3 max-h-48 overflow-y-auto">
                        <p className="text-gray-400 text-xs mb-2">{searchResults.length} results</p>
                        {searchResults.map(msg => (
                            <div key={msg._id} className="py-2 border-b border-gray-700">
                                <p className="text-blue-400 text-xs">{msg.senderName}</p>
                                <p className="text-gray-300 text-sm">{msg.text}</p>
                            </div>
                        ))}
                    </div>
                )}

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-6 py-4 space-y-1">
                    {(messages[roomKey] || []).map((msg, i) => (
                        <MessageBubble key={msg._id || i} msg={msg} roomKey={roomKey} />
                    ))}
                    {typingUser && (
                        <div className="flex items-center gap-2 text-gray-400 text-sm py-2">
                            <div className="flex gap-1">
                                {[0, 150, 300].map(delay => (
                                    <span key={delay}
                                        className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                                        style={{ animationDelay: `${delay}ms` }}
                                    ></span>
                                ))}
                            </div>
                            <span>{typingUser} is typing...</span>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <ChatInput roomKey={roomKey} roomType={activeRoomType} />
            </div>

            {/* Profile Modal */}
            {showProfile && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50"
                    onClick={() => setShowProfile(null)}>
                    <div className="bg-gray-800 rounded-2xl p-6 w-80 text-center" onClick={e => e.stopPropagation()}>
                        <div className="w-20 h-20 rounded-full bg-blue-600 flex items-center justify-center mx-auto mb-4 text-3xl font-bold text-white">
                            {showProfile.avatar
                                ? <img src={showProfile.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                                : showProfile.username?.[0]?.toUpperCase()
                            }
                        </div>
                        <h3 className="text-white font-bold text-xl">{showProfile.username}</h3>
                        <p className="text-gray-400 text-sm mt-1">{showProfile.email || ''}</p>
                        {showProfile.bio && <p className="text-gray-300 text-sm mt-3">{showProfile.bio}</p>}
                        <div className="flex items-center justify-center gap-2 mt-3">
                            <span className={`w-2 h-2 rounded-full ${showProfile.isOnline ? 'bg-green-400' : 'bg-gray-500'}`}></span>
                            <span className="text-gray-400 text-xs">{showProfile.isOnline ? 'Online' : 'Offline'}</span>
                        </div>
                        <button onClick={() => setShowProfile(null)}
                            className="mt-4 w-full bg-gray-700 text-white py-2 rounded-lg text-sm hover:bg-gray-600 transition">
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}