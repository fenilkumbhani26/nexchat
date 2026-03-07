import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useChatStore from '../store/chatStore';
import UnreadBadge from './UnreadBadge';
import api from '../api';
import toast from 'react-hot-toast';

const PUBLIC_ROOMS = ['General', 'Technology', 'Random', 'Sports', 'Music'];

export default function Sidebar() {
    const { user, logout } = useAuth();
    const {
        activeRoom, setActiveRoom,
        onlineUsers, allUsers, myGroups,
        setAllUsers, setMyGroups, setPublicGroups,
        setShowProfile, unreadCounts, clearUnread,
    } = useChatStore();

    const [tab, setTab] = useState('rooms');
    const [search, setSearch] = useState('');
    const [showNewGroup, setShowNewGroup] = useState(false);
    const [groupName, setGroupName] = useState('');
    const [groupDesc, setGroupDesc] = useState('');
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [joinConfirm, setJoinConfirm] = useState(null); // room name

    useEffect(() => {
        fetchUsers();
        fetchGroups();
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

    const createGroup = async () => {
        if (!groupName.trim()) return toast.error('Group name required');
        try {
            const res = await api.post('/api/groups/create', {
                name: groupName,
                description: groupDesc,
                memberIds: selectedMembers,
            });
            setMyGroups([...myGroups, res.data]);
            setShowNewGroup(false);
            setGroupName('');
            setGroupDesc('');
            setSelectedMembers([]);
            toast.success('Group created!');
            setActiveRoom(`group_${res.data._id}`, 'group', null, res.data);
        } catch {
            toast.error('Failed to create group');
        }
    };

    const handleRoomClick = (room, type, peer, group) => {
        const key = type === 'private' && peer
            ? [user.id, peer._id].sort().join('_')
            : type === 'group' && group
                ? `group_${group._id}`
                : room;

        // If switching to a NEW public room — show confirm
        if (type === 'public' && activeRoom !== room) {
            setJoinConfirm(room);
            return;
        }

        if (type === 'public' && activeRoom === room) {
            return; // Already in this room
        }

        clearUnread(key);
        setActiveRoom(room, type, peer, group);
    };

    const filteredUsers = allUsers.filter(u =>
        u.username.toLowerCase().includes(search.toLowerCase())
    );

    const getPrivateRoom = (otherId) => [user.id, otherId].sort().join('_');

    return (
        <div className="w-72 bg-gray-900 flex flex-col h-full border-r border-gray-800 flex-shrink-0">

            {/* Header */}
            <div className="p-4 border-b border-gray-800">
                <div className="flex items-center justify-between">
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
                        className="text-gray-500 hover:text-red-400 text-xs transition px-2 py-1 rounded-lg hover:bg-gray-800"
                    >
                        Logout
                    </button>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-gray-800">
                {['rooms', 'people', 'groups'].map(t => (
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
            {(tab === 'people' || tab === 'groups') && (
                <div className="p-3">
                    <div className="flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-2">
                        <span className="text-gray-500 text-sm">🔍</span>
                        <input
                            type="text"
                            placeholder="Search..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="flex-1 bg-transparent text-white text-sm outline-none placeholder-gray-600"
                        />
                    </div>
                </div>
            )}

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-3 space-y-0.5 scrollbar-hide">

                {/* ── Rooms Tab ── */}
                {tab === 'rooms' && (
                    <>
                        <p className="text-gray-600 text-xs font-semibold uppercase tracking-wider px-3 py-2">
                            Public Rooms
                        </p>
                        {PUBLIC_ROOMS.map(room => (
                            <div key={room} className="relative group">
                                <button
                                    onClick={() => handleRoomClick(room, 'public', null, null)}
                                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${activeRoom === room
                                        ? 'bg-blue-600 text-white shadow-lg'
                                        : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                                        }`}>
                                    <span className={`text-base ${activeRoom === room ? 'text-white' : 'text-gray-600'}`}>#</span>
                                    <span className="flex-1 text-left font-medium">{room}</span>
                                    <UnreadBadge count={unreadCounts[room]} />
                                </button>
                            </div>
                        ))}
                        {/* Online Users */}
                        {onlineUsers.length > 0 && (
                            <>
                                <p className="text-gray-600 text-xs font-semibold uppercase tracking-wider px-3 pt-4 pb-2">
                                    Online — {onlineUsers.length}
                                </p>
                                {onlineUsers.map((u, i) => (
                                    <div key={i} className="flex items-center gap-2 px-3 py-1.5">
                                        <span className="w-2 h-2 bg-green-400 rounded-full flex-shrink-0 shadow-sm shadow-green-400"></span>
                                        <span className="text-gray-400 text-sm">{u.username}</span>
                                    </div>
                                ))}
                            </>
                        )}
                    </>
                )}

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
                                        <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-gray-900 ${u.isOnline ? 'bg-green-400' : 'bg-gray-600'
                                            }`}></span>
                                    </div>
                                    <div className="text-left flex-1 min-w-0">
                                        <p className="text-sm font-medium truncate">{u.username}</p>
                                        <p className={`text-xs ${u.isOnline ? 'text-green-400' : 'text-gray-600'}`}>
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
                        <button
                            onClick={() => setShowNewGroup(true)}
                            className="w-full flex items-center gap-2 px-3 py-2.5 bg-blue-600 hover:bg-blue-700 rounded-xl text-white text-sm font-semibold transition mb-3 shadow-lg"
                        >
                            <span className="text-lg leading-none">+</span>
                            New Group
                        </button>

                        {myGroups.length === 0 && (
                            <div className="text-center py-8">
                                <p className="text-4xl mb-3">👥</p>
                                <p className="text-gray-500 text-sm">No groups yet</p>
                                <p className="text-gray-600 text-xs">Create one above!</p>
                            </div>
                        )}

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
                                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow">
                                            {g.name[0].toUpperCase()}
                                        </div>
                                        <div className="text-left flex-1 min-w-0">
                                            <p className="text-sm font-medium truncate">{g.name}</p>
                                            <p className="text-xs text-gray-500">{g.members?.length} members</p>
                                        </div>
                                        <UnreadBadge count={unreadCounts[groupKey]} />
                                    </button>
                                );
                            })}
                    </>
                )}
            </div>

            {/* Create Group Modal */}
            {showNewGroup && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4">
                    <div className="bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-2xl border border-gray-700">
                        <h3 className="text-white font-bold text-lg mb-1">Create Group</h3>
                        <p className="text-gray-500 text-sm mb-4">Add members and start chatting</p>

                        <input type="text" placeholder="Group name *"
                            value={groupName} onChange={e => setGroupName(e.target.value)}
                            className="w-full bg-gray-700 text-white rounded-xl px-4 py-3 mb-3 outline-none text-sm placeholder-gray-500 border border-gray-600 focus:border-blue-500"
                        />
                        <input type="text" placeholder="Description (optional)"
                            value={groupDesc} onChange={e => setGroupDesc(e.target.value)}
                            className="w-full bg-gray-700 text-white rounded-xl px-4 py-3 mb-4 outline-none text-sm placeholder-gray-500 border border-gray-600 focus:border-blue-500"
                        />

                        <p className="text-gray-400 text-xs font-semibold uppercase mb-2">Add Members</p>
                        <div className="max-h-40 overflow-y-auto space-y-1 mb-5 bg-gray-750 rounded-xl">
                            {allUsers.map(u => (
                                <label key={u._id}
                                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-700 cursor-pointer transition">
                                    <input type="checkbox"
                                        checked={selectedMembers.includes(u._id)}
                                        onChange={e => {
                                            if (e.target.checked) setSelectedMembers([...selectedMembers, u._id]);
                                            else setSelectedMembers(selectedMembers.filter(id => id !== u._id));
                                        }}
                                        className="accent-blue-500 w-4 h-4"
                                    />
                                    <div className="w-7 h-7 rounded-full bg-gray-600 flex items-center justify-center text-white text-xs font-bold">
                                        {u.username[0].toUpperCase()}
                                    </div>
                                    <span className="text-white text-sm">{u.username}</span>
                                </label>
                            ))}
                        </div>

                        <div className="flex gap-3">
                            <button onClick={() => { setShowNewGroup(false); setGroupName(''); setGroupDesc(''); setSelectedMembers([]); }}
                                className="flex-1 py-2.5 rounded-xl bg-gray-700 text-white text-sm hover:bg-gray-600 transition font-medium">
                                Cancel
                            </button>
                            <button onClick={createGroup}
                                className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition shadow-lg">
                                Create Group
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Room Join Confirm — WhatsApp style */}
            {joinConfirm && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4">
                    <div className="bg-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl border border-gray-700 text-center">
                        <div className="w-14 h-14 bg-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
                            #
                        </div>
                        <h3 className="text-white font-bold text-lg mb-1">Join #{joinConfirm}?</h3>
                        <p className="text-gray-400 text-sm mb-6">
                            You are about to join the <span className="text-white font-medium">#{joinConfirm}</span> room. Others will see that you joined.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setJoinConfirm(null)}
                                className="flex-1 py-2.5 rounded-xl bg-gray-700 text-white text-sm hover:bg-gray-600 transition font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    clearUnread(joinConfirm);
                                    setActiveRoom(joinConfirm, 'public', null, null);
                                    setJoinConfirm(null);
                                }}
                                className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition"
                            >
                                Join Room
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}