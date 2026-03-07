import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useChatStore from '../store/chatStore';
import UnreadBadge from './UnreadBadge';
import PublicGroupsList from './PublicGroupsList';
import api from '../api';
import socket from '../socket';
import { Search, Plus } from 'lucide-react';

export default function Sidebar({ onClose }) {
    const { user, logout } = useAuth();
    const {
        activeRoom, setActiveRoom,
        onlineUsers, allUsers, myGroups,
        setAllUsers, setMyGroups, setPublicGroups,
        setShowProfile, unreadCounts, clearUnread,
        setShowCreateGroup,
    } = useChatStore();

    const [tab, setTab] = useState('people');
    const [search, setSearch] = useState('');
    const [joinConfirm, setJoinConfirm] = useState(null);

    useEffect(() => {
        fetchUsers();
        fetchGroups();

        // Re-fetch when socket reconnects
        socket.on('connect', () => {
            fetchUsers();
            fetchGroups();
        });

        return () => socket.off('connect');
    }, []);

    const fetchUsers = async () => {
        try {
            const res = await api.get('/api/users');
            setAllUsers(res.data);
        } catch { }
    };

    const fetchGroups = async () => {
        try {
            const [my, pub] = await Promise.all([
                api.get('/api/groups/my'),
                api.get('/api/groups/public'),
            ]);
            setMyGroups(my.data);
            setPublicGroups(pub.data);
        } catch { }
    };

    const handleRoomClick = (room, type, peer, group) => {
        const key = type === 'private' && peer
            ? [user.id, peer._id].sort().join('_')
            : type === 'group' && group
                ? `group_${group._id}`
                : room;

        clearUnread(key);
        setActiveRoom(room, type, peer, group);
        if (onClose) onClose();
    };

    const filteredUsers = allUsers.filter(u =>
        u.username.toLowerCase().includes(search.toLowerCase())
    );

    const getPrivateRoom = (otherId) => [user.id, otherId].sort().join('_');

    return (
        <div className="w-72 bg-gray-900 flex flex-col h-full border-r border-gray-800 flex-shrink-0 relative">

            {/* Mobile close button */}
            <button
                onClick={onClose}
                className="md:hidden text-gray-500 hover:text-white p-1.5 rounded-lg hover:bg-gray-700 transition absolute top-3 right-3 z-10"
            >
                ✕
            </button>

            {/* Header */}
            <div className="p-4 border-b border-gray-800">
                <div className="flex items-center justify-between pr-6 md:pr-0">
                    <div className="flex items-center gap-3 cursor-pointer" onClick={() => setShowProfile(user)}>
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-lg">
                            {user.avatar
                                ? <img src={user.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                                : user.username[0].toUpperCase()
                            }
                        </div>
                        <div>
                            <p className="text-white text-sm font-semibold leading-tight">{user.username}</p>
                            <div className="flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-green-400 rounded-full"></span>
                                <p className="text-green-400 text-xs">Online</p>
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={logout}
                        className="hidden md:block text-gray-500 hover:text-red-400 text-xs transition px-2 py-1 rounded-lg hover:bg-gray-800"
                    >
                        Logout
                    </button>
                </div>
            </div>

            {/* Tabs — only People & Groups */}
            <div className="flex border-b border-gray-800">
                {['people', 'groups'].map(t => (
                    <button key={t} onClick={() => setTab(t)}
                        className={`flex-1 py-3 text-xs font-semibold capitalize transition relative ${tab === t
                            ? 'text-blue-400'
                            : 'text-gray-500 hover:text-gray-300'
                            }`}>
                        {t}
                        {tab === t && (
                            <span className="absolute bottom-0 left-1/4 right-1/4 h-0.5 bg-blue-400 rounded-full"></span>
                        )}
                    </button>
                ))}
            </div>

            {/* Search */}
            <div className="p-3">
                <div className="flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-2">
                    <span className="text-gray-500 text-sm"><Search className="w-4 h-4" /></span>
                    <input
                        type="text"
                        placeholder="Search..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="flex-1 bg-transparent text-white text-sm outline-none placeholder-gray-600"
                    />
                </div>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-3 space-y-0.5 scrollbar-hide">

                {/* ── People Tab ── */}
                {tab === 'people' && (
                    <>
                        <p className="text-gray-600 text-xs font-semibold uppercase tracking-wider px-3 py-2">
                            All Users ({filteredUsers.length})
                        </p>
                        {filteredUsers.length === 0 && (
                            <p className="text-gray-600 text-sm text-center py-8">No users found</p>
                        )}
                        {filteredUsers.map(u => {
                            const privateRoom = getPrivateRoom(u._id);
                            return (
                                <button key={u._id}
                                    onClick={() => handleRoomClick(privateRoom, 'private', u, null)}
                                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${activeRoom === privateRoom
                                        ? 'bg-blue-600 text-white'
                                        : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                                        }`}>
                                    <div className="relative flex-shrink-0">
                                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gray-600 to-gray-700 flex items-center justify-center text-white text-xs font-bold shadow">
                                            {u.avatar
                                                ? <img src={u.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                                                : u.username[0].toUpperCase()
                                            }
                                        </div>
                                        <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-gray-900 ${u.isOnline ? 'bg-green-400' : 'bg-gray-600'}`}></span>
                                    </div>
                                    <div className="text-left flex-1 min-w-0">
                                        <p className="text-sm font-medium truncate">{u.username}</p>
                                        <p className={`text-xs ${activeRoom === privateRoom
                                            ? 'text-blue-200'
                                            : u.isOnline ? 'text-green-400' : 'text-gray-600'
                                            }`}>
                                            {u.isOnline ? 'Online' : 'Offline'}
                                        </p>
                                    </div>
                                    <UnreadBadge count={unreadCounts[privateRoom]} />
                                </button>
                            );
                        })}
                    </>
                )}

                {/* ── Groups Tab ── */}
                {tab === 'groups' && (
                    <>
                        {/* New Group Button */}
                        <button
                            onClick={() => setShowCreateGroup(true)}
                            className="w-full flex items-center gap-2 px-3 py-2.5 bg-blue-600 hover:bg-blue-700 rounded-xl text-white text-sm font-semibold transition mb-3 shadow-lg"
                        >
                            <span className="text-lg leading-none"><Plus className="w-4 h-4" /></span>
                            New Group
                        </button>

                        {/* My Groups */}
                        {myGroups.length === 0 ? (
                            <div className="text-center py-6">
                                <p className="text-3xl mb-2">👥</p>
                                <p className="text-gray-500 text-sm">No groups yet</p>
                                <p className="text-gray-600 text-xs">Create or join one below!</p>
                            </div>
                        ) : (
                            <>
                                <p className="text-gray-600 text-xs font-semibold uppercase tracking-wider px-3 py-2">
                                    My Groups ({myGroups.length})
                                </p>
                                {myGroups
                                    .filter(g => g.name.toLowerCase().includes(search.toLowerCase()))
                                    .map(g => {
                                        const groupKey = `group_${g._id}`;
                                        return (
                                            <button key={g._id}
                                                onClick={() => handleRoomClick(groupKey, 'group', null, g)}
                                                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${activeRoom === groupKey
                                                    ? 'bg-blue-600 text-white'
                                                    : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                                                    }`}>
                                                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow overflow-hidden">
                                                    {g.avatar
                                                        ? <img src={g.avatar} className="w-full h-full object-cover" alt="" />
                                                        : g.name[0].toUpperCase()
                                                    }
                                                </div>
                                                <div className="text-left flex-1 min-w-0">
                                                    <p className="text-sm font-medium truncate flex items-center gap-1">
                                                        {g.name}
                                                        {/* isPublic badge on group item */}
                                                        <span className="text-xs opacity-60">
                                                            {g.isPublic ? '🌐' : '🔒'}
                                                        </span>
                                                    </p>
                                                    <p className={`text-xs ${activeRoom === groupKey ? 'text-blue-200' : 'text-gray-500'}`}>
                                                        {g.members?.length} members
                                                    </p>
                                                </div>
                                                <UnreadBadge count={unreadCounts[groupKey]} />
                                            </button>
                                        );
                                    })}
                            </>
                        )}

                        {/* Discover Public Groups */}
                        <PublicGroupsList
                            onJoin={(g) => {
                                setMyGroups([...myGroups, g]);
                                handleRoomClick(`group_${g._id}`, 'group', null, g);
                            }}
                        />
                    </>
                )}
            </div>
        </div>
    );
}