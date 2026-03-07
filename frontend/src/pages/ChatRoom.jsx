import { useEffect, useRef, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import useChatStore from '../store/chatStore';
import socket from '../socket';
import api from '../api';
import toast from 'react-hot-toast';
import Sidebar from '../components/Sidebar';
import MessageBubble from '../components/MessageBubble';
import ChatInput from '../components/ChatInput';
import WelcomeScreen from '../components/WelcomeScreen';
import GroupInfoPanel from '../components/GroupInfoPanel';
import { useNotification } from '../hooks/useNotification';
import { format, isToday, isYesterday } from 'date-fns';

export default function ChatRoom() {
    const { user } = useAuth();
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
        showCreateGroup, setShowCreateGroup,
        allUsers, myGroups, setMyGroups,
        setActiveRoom,
    } = useChatStore();

    const { playSound, showBrowserNotification, requestPermission } = useNotification();
    const [typingUser, setTypingUser] = useState('');
    const [isConnected, setIsConnected] = useState(false);
    const [showSidebar, setShowSidebar] = useState(false);

    // Create group state
    const [groupName, setGroupName] = useState('');
    const [groupDesc, setGroupDesc] = useState('');
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [isPublic, setIsPublic] = useState(true);
    const [showGroupInfo, setShowGroupInfo] = useState(false);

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

    // ── Single reset function used everywhere ──
    const resetGroupModal = () => {
        setGroupName('');
        setGroupDesc('');
        setSelectedMembers([]);
        setIsPublic(true);       // ← always reset to Public
        setShowCreateGroup(false);
    };

    useEffect(() => { requestPermission(); }, []);

    // Connect socket
    useEffect(() => {
        if (!socket.connected) socket.connect();
        socket.on('connect', () => {
            setIsConnected(true);
            // Re-fetch fresh data on reconnect
            useChatStore.getState().setMyGroups([]);
            useChatStore.getState().setAllUsers([]);
        });
        socket.on('disconnect', () => setIsConnected(false));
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

        if (activeRoomType === 'private' && activePeer) {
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
            if (msg.senderName !== user.username) {
                playSound();
                showBrowserNotification(
                    msg.senderName,
                    msg.text || (msg.fileType === 'image' ? '📷 Image' : '📎 File')
                );
                if (document.hidden) incrementUnread(roomKey);
            }
        });
        socket.on('user_joined', data => addMessage(roomKey, { system: true, text: data.message }));
        socket.on('reaction_updated', ({ messageId, reactions }) => updateReaction(roomKey, messageId, reactions));
        socket.on('message_deleted', ({ messageId }) => markDeleted(roomKey, messageId));
        socket.on('user_typing', ({ username, room }) => { if (room === roomKey) setTypingUser(username); });
        socket.on('user_stop_typing', ({ room }) => { if (room === roomKey) setTypingUser(''); });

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

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages[roomKey]]);

    useEffect(() => {
        setShowSidebar(false);
        setShowGroupInfo(false);
    }, [activeRoom]);

    const handleSearch = async () => {
        if (!searchQuery.trim()) return;
        try {
            const res = await api.get('/api/messages/search', {
                params: { q: searchQuery, room: roomKey }
            });
            setSearchResults(res.data);
        } catch { }
    };

    const createGroup = async () => {
        if (!groupName.trim()) return toast.error('Group name required');
        try {
            const res = await api.post('/api/groups/create', {
                name: groupName,
                description: groupDesc,
                memberIds: selectedMembers,
                isPublic: isPublic,   // ← send isPublic to backend
            });
            setMyGroups([...myGroups, res.data]);
            toast.success(`${isPublic ? '🌐 Public' : '🔒 Private'} group created!`);
            setActiveRoom(`group_${res.data._id}`, 'group', null, res.data);
            resetGroupModal(); // ← resets everything including isPublic
        } catch {
            toast.error('Failed to create group');
        }
    };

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
        : activeGroup?.name;

    const roomSubtitle = activeRoomType === 'private'
        ? (activePeer?.isOnline ? '🟢 Online' : '⚫ Offline')
        : `${activeGroup?.members?.length || 0} members`;

    const grouped = groupMessagesByDate(messages[roomKey]);

    return (
        <div className="h-screen flex bg-gray-900 overflow-hidden">
            <Toaster position="top-right" toastOptions={{
                style: { background: '#1f2937', color: '#fff', border: '1px solid #374151' }
            }} />

            {/* Mobile Overlay */}
            {showSidebar && (
                <div
                    className="fixed inset-0 bg-black bg-opacity-60 z-20 md:hidden"
                    onClick={() => setShowSidebar(false)}
                />
            )}

            {/* Sidebar */}
            <div className={`
                fixed md:relative z-30 md:z-auto h-full
                transition-transform duration-300 ease-in-out
                ${showSidebar ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
            `}>
                <Sidebar onClose={() => setShowSidebar(false)} />
            </div>

            {/* Main Area */}
            <div className="flex-1 flex flex-col min-w-0">

                {!hasActiveRoom ? (
                    <>
                        {/* Mobile top bar on welcome screen */}
                        <div className="md:hidden bg-gray-800 border-b border-gray-700 px-4 py-3 flex items-center gap-3">
                            <button onClick={() => setShowSidebar(true)}
                                className="text-gray-400 hover:text-white p-1">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                            </button>
                            <div className="flex items-center gap-2">
                                <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-lg flex items-center justify-center">
                                    <span className="text-white font-black text-xs">N</span>
                                </div>
                                <span className="text-white font-bold">
                                    Nex<span className="text-cyan-400">chat</span>
                                </span>
                            </div>
                        </div>
                        <WelcomeScreen username={user.username} />
                    </>
                ) : (
                    <>
                        {/* Header */}
                        <div className="bg-gray-800 border-b border-gray-700 px-4 md:px-6 py-3 flex items-center justify-between flex-shrink-0">
                            <div className="flex items-center gap-3">
                                {/* Mobile hamburger */}
                                <button
                                    onClick={() => setShowSidebar(true)}
                                    className="md:hidden text-gray-400 hover:text-white p-1 rounded-lg hover:bg-gray-700 transition"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                    </svg>
                                </button>

                                {activeRoomType === 'private' && activePeer && (
                                    <div className="relative">
                                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gray-600 to-gray-700 flex items-center justify-center text-white text-sm font-bold shadow">
                                            {activePeer.avatar
                                                ? <img src={activePeer.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                                                : activePeer.username[0].toUpperCase()
                                            }
                                        </div>
                                        <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-gray-800 ${activePeer.isOnline ? 'bg-green-400' : 'bg-gray-600'}`}></span>
                                    </div>
                                )}
                                {activeRoomType === 'group' && (
                                    <div
                                        className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center text-white text-sm font-bold shadow cursor-pointer hover:opacity-80 transition"
                                        onClick={() => setShowGroupInfo(v => !v)}
                                    >
                                        {activeGroup?.name?.[0]?.toUpperCase()}
                                    </div>
                                )}

                                <div
                                    className={activeRoomType === 'group' ? 'cursor-pointer hover:opacity-80 transition' : ''}
                                    onClick={() => activeRoomType === 'group' && setShowGroupInfo(v => !v)}
                                >
                                    <h2 className="text-white font-bold leading-tight text-sm md:text-base flex items-center gap-1.5">
                                        {roomTitle}
                                        {activeRoomType === 'group' && (
                                            <span className="text-xs text-gray-400">
                                                {activeGroup?.isPublic ? '🌐' : '🔒'}
                                            </span>
                                        )}
                                    </h2>
                                    <p className="text-gray-400 text-xs">{roomSubtitle}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-1 md:gap-2">
                                <div className={`hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs ${isConnected ? 'text-green-400' : 'text-red-400'}`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`}></span>
                                    <span className="hidden md:inline">{isConnected ? 'Connected' : 'Reconnecting...'}</span>
                                </div>
                                {/* Group Info button — only for groups */}
                                {activeRoomType === 'group' && (
                                    <button
                                        onClick={() => setShowGroupInfo(v => !v)}
                                        className={`p-2 rounded-lg transition text-sm ${showGroupInfo ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
                                        title="Group Info"
                                    >
                                        👥
                                    </button>
                                )}
                                <button onClick={toggleSearch}
                                    className={`p-2 rounded-lg transition text-sm ${showSearch ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}>
                                    🔍
                                </button>
                            </div>
                        </div>

                        {/* Search Bar */}
                        {showSearch && (
                            <div className="bg-gray-800 border-b border-gray-700 px-4 md:px-6 py-3 flex gap-2 flex-shrink-0">
                                <input
                                    type="text"
                                    placeholder="Search messages..."
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleSearch()}
                                    className="flex-1 bg-gray-700 text-white rounded-xl px-4 py-2 text-sm outline-none placeholder-gray-500 border border-gray-600 focus:border-blue-500"
                                />
                                <button onClick={handleSearch}
                                    className="bg-blue-600 text-white px-3 md:px-4 py-2 rounded-xl text-sm hover:bg-blue-700 transition font-medium">
                                    Search
                                </button>
                            </div>
                        )}

                        {/* Search Results */}
                        {showSearch && searchResults.length > 0 && (
                            <div className="bg-gray-800 border-b border-gray-700 px-4 md:px-6 py-3 max-h-48 overflow-y-auto flex-shrink-0">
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
                        <div className="flex-1 overflow-y-auto px-3 md:px-6 py-4 space-y-1 scrollbar-hide">
                            {(!messages[roomKey] || messages[roomKey].length === 0) && (
                                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                                    <div className="text-5xl mb-4">
                                        {activeRoomType === 'private' ? '👤' : '👥'}
                                    </div>
                                    <p className="text-white font-semibold text-lg">
                                        {activeRoomType === 'private'
                                            ? `Start chatting with ${activePeer?.username}`
                                            : `Welcome to ${activeGroup?.name}`}
                                    </p>
                                    <p className="text-gray-500 text-sm mt-2">Be the first to send a message!</p>
                                </div>
                            )}

                            {grouped.map((item, i) => {
                                if (item.type === 'date') return (
                                    <div key={`date-${i}`} className="flex items-center gap-3 py-3">
                                        <div className="flex-1 h-px bg-gray-800"></div>
                                        <span className="text-gray-600 text-xs font-medium px-2 whitespace-nowrap">{item.label}</span>
                                        <div className="flex-1 h-px bg-gray-800"></div>
                                    </div>
                                );
                                return <MessageBubble key={item._id || i} msg={item} roomKey={roomKey} />;
                            })}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Typing indicator */}
                        {typingUser && (
                            <div className="px-4 md:px-6 py-2 bg-gray-900 flex items-center gap-2 border-t border-gray-800">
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

            {/* ── Create Group Modal — Centered with blur backdrop ── */}
            {showCreateGroup && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4"
                    style={{ backdropFilter: 'blur(4px)', backgroundColor: 'rgba(0,0,0,0.65)' }}
                    onClick={resetGroupModal}
                >
                    <div
                        className="bg-gray-800 rounded-2xl shadow-2xl border border-gray-700 w-full max-w-md flex flex-col"
                        style={{ maxHeight: '90vh' }}
                        onClick={e => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-700 flex-shrink-0">
                            <div>
                                <h3 className="text-white font-bold text-lg">Create New Group</h3>
                                <p className="text-gray-500 text-sm">Add members and start chatting</p>
                            </div>
                            <button
                                onClick={resetGroupModal}
                                className="w-8 h-8 rounded-full bg-gray-700 hover:bg-gray-600 flex items-center justify-center text-gray-400 hover:text-white transition"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Body — scrollable */}
                        <div className="px-6 py-4 space-y-4 overflow-y-auto flex-1">

                            {/* Group Name */}
                            <div>
                                <label className="text-gray-400 text-xs font-semibold uppercase mb-1.5 block">
                                    Group Name *
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Project Team, Friends..."
                                    value={groupName}
                                    onChange={e => setGroupName(e.target.value)}
                                    className="w-full bg-gray-700 text-white rounded-xl px-4 py-3 outline-none text-sm placeholder-gray-500 border border-gray-600 focus:border-blue-500 transition"
                                />
                            </div>

                            {/* Description */}
                            <div>
                                <label className="text-gray-400 text-xs font-semibold uppercase mb-1.5 block">
                                    Description <span className="text-gray-600 normal-case">(optional)</span>
                                </label>
                                <input
                                    type="text"
                                    placeholder="What is this group about?"
                                    value={groupDesc}
                                    onChange={e => setGroupDesc(e.target.value)}
                                    className="w-full bg-gray-700 text-white rounded-xl px-4 py-3 outline-none text-sm placeholder-gray-500 border border-gray-600 focus:border-blue-500 transition"
                                />
                            </div>

                            {/* ── isPublic Toggle ── */}
                            <div>
                                <label className="text-gray-400 text-xs font-semibold uppercase mb-1.5 block">
                                    Group Type
                                </label>
                                <div className="flex gap-3">
                                    <button
                                        onClick={() => setIsPublic(true)}
                                        className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium transition ${isPublic
                                            ? 'bg-blue-600 border-blue-500 text-white shadow-lg'
                                            : 'bg-gray-700 border-gray-600 text-gray-400 hover:text-white'
                                            }`}
                                    >
                                        <span>🌐</span> Public
                                    </button>
                                    <button
                                        onClick={() => setIsPublic(false)}
                                        className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium transition ${!isPublic
                                            ? 'bg-purple-600 border-purple-500 text-white shadow-lg'
                                            : 'bg-gray-700 border-gray-600 text-gray-400 hover:text-white'
                                            }`}
                                    >
                                        <span>🔒</span> Private
                                    </button>
                                </div>
                                <p className="text-gray-600 text-xs mt-1.5">
                                    {isPublic
                                        ? '🌐 Anyone can find and join this group'
                                        : '🔒 Only invited members can join — not discoverable'
                                    }
                                </p>
                            </div>

                            {/* Add Members */}
                            <div>
                                <label className="text-gray-400 text-xs font-semibold uppercase mb-1.5 block">
                                    Add Members
                                    {selectedMembers.length > 0 && (
                                        <span className="ml-2 bg-blue-600 text-white text-xs px-2 py-0.5 rounded-full normal-case">
                                            {selectedMembers.length} selected
                                        </span>
                                    )}
                                </label>
                                <div className="max-h-44 overflow-y-auto space-y-1 rounded-xl border border-gray-700 p-1">
                                    {allUsers.length === 0 && (
                                        <p className="text-gray-500 text-sm text-center py-4">No users available</p>
                                    )}
                                    {allUsers.map(u => (
                                        <label
                                            key={u._id}
                                            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition ${selectedMembers.includes(u._id)
                                                ? 'bg-blue-600 bg-opacity-20 border border-blue-500 border-opacity-40'
                                                : 'hover:bg-gray-700'
                                                }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selectedMembers.includes(u._id)}
                                                onChange={e => {
                                                    if (e.target.checked)
                                                        setSelectedMembers([...selectedMembers, u._id]);
                                                    else
                                                        setSelectedMembers(selectedMembers.filter(id => id !== u._id));
                                                }}
                                                className="accent-blue-500 w-4 h-4"
                                            />
                                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-gray-600 to-gray-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                                                {u.username[0].toUpperCase()}
                                            </div>
                                            <div className="flex-1">
                                                <p className="text-white text-sm font-medium">{u.username}</p>
                                                <p className={`text-xs ${u.isOnline ? 'text-green-400' : 'text-gray-500'}`}>
                                                    {u.isOnline ? '🟢 Online' : '⚫ Offline'}
                                                </p>
                                            </div>
                                            {selectedMembers.includes(u._id) && (
                                                <span className="text-blue-400 text-sm font-bold">✓</span>
                                            )}
                                        </label>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="px-6 pb-6 pt-3 flex gap-3 flex-shrink-0 border-t border-gray-700">
                            <button
                                onClick={resetGroupModal}
                                className="flex-1 py-3 rounded-xl bg-gray-700 hover:bg-gray-600 text-white text-sm font-medium transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={createGroup}
                                disabled={!groupName.trim()}
                                className={`flex-1 py-3 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold transition shadow-lg ${isPublic
                                    ? 'bg-blue-600 hover:bg-blue-700'
                                    : 'bg-purple-600 hover:bg-purple-700'
                                    }`}
                            >
                                Create {isPublic ? '🌐 Public' : '🔒 Private'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Group Info Panel — WhatsApp style */}
            {showGroupInfo && activeRoomType === 'group' && (
                <GroupInfoPanel
                    group={activeGroup}
                    onClose={() => setShowGroupInfo(false)}
                />
            )}

            {/* Profile Modal */}
            {showProfile && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4"
                    onClick={() => setShowProfile(null)}>
                    <div className="bg-gray-800 rounded-2xl p-6 w-full max-w-sm text-center shadow-2xl border border-gray-700"
                        onClick={e => e.stopPropagation()}>
                        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center mx-auto mb-4 text-3xl font-bold text-white shadow-xl">
                            {showProfile.avatar
                                ? <img src={showProfile.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                                : showProfile.username?.[0]?.toUpperCase()
                            }
                        </div>
                        <h3 className="text-white font-bold text-xl">{showProfile.username}</h3>
                        {showProfile.email && <p className="text-gray-400 text-sm mt-1">{showProfile.email}</p>}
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