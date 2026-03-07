import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useChatStore from '../store/chatStore';
import api from '../api';
import toast from 'react-hot-toast';

const PUBLIC_ROOMS = ['General', 'Technology', 'Random', 'Sports', 'Music'];

export default function Sidebar() {
    const { user, logout } = useAuth();
    const {
        activeRoom, setActiveRoom,
        onlineUsers, allUsers, myGroups,
        setAllUsers, setMyGroups, setPublicGroups,
        setShowProfile
    } = useChatStore();

    const [tab, setTab] = useState('rooms'); // rooms | people | groups
    const [search, setSearch] = useState('');
    const [showNewGroup, setShowNewGroup] = useState(false);
    const [groupName, setGroupName] = useState('');
    const [groupDesc, setGroupDesc] = useState('');
    const [selectedMembers, setSelectedMembers] = useState([]);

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
            setGroupName(''); setGroupDesc(''); setSelectedMembers([]);
            toast.success('Group created!');
            setActiveRoom(`group_${res.data._id}`, 'group', null, res.data);
        } catch {
            toast.error('Failed to create group');
        }
    };

    const filteredUsers = allUsers.filter(u =>
        u.username.toLowerCase().includes(search.toLowerCase())
    );

    const getPrivateRoom = (otherId) => [user.id, otherId].sort().join('_');

    return (
        <div className="w-72 bg-gray-900 flex flex-col h-full">

            {/* Header */}
            <div className="p-4 border-b border-gray-700 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div
                        onClick={() => setShowProfile(user)}
                        className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center cursor-pointer text-white font-bold text-sm"
                    >
                        {user.avatar
                            ? <img src={user.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                            : user.username[0].toUpperCase()
                        }
                    </div>
                    <div>
                        <p className="text-white text-sm font-semibold">{user.username}</p>
                        <p className="text-green-400 text-xs">Online</p>
                    </div>
                </div>
                <button onClick={logout} className="text-gray-400 hover:text-white text-xs transition">
                    Logout
                </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-gray-700">
                {['rooms', 'people', 'groups'].map(t => (
                    <button key={t} onClick={() => setTab(t)}
                        className={`flex-1 py-2 text-xs font-semibold capitalize transition ${tab === t ? 'text-blue-400 border-b-2 border-blue-400' : 'text-gray-400 hover:text-white'
                            }`}>
                        {t}
                    </button>
                ))}
            </div>

            {/* Search */}
            {(tab === 'people' || tab === 'groups') && (
                <div className="p-3">
                    <input
                        type="text"
                        placeholder="Search..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full bg-gray-800 text-white text-sm rounded-lg px-3 py-2 outline-none placeholder-gray-500"
                    />
                </div>
            )}

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-3 space-y-1">

                {/* Public Rooms Tab */}
                {tab === 'rooms' && (
                    <>
                        <p className="text-gray-500 text-xs font-semibold uppercase px-2 mb-2">Public Rooms</p>
                        {PUBLIC_ROOMS.map(room => (
                            <button key={room}
                                onClick={() => setActiveRoom(room, 'public', null, null)}
                                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${activeRoom === room ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-800'
                                    }`}>
                                <span className="text-gray-400">#</span>
                                {room}
                            </button>
                        ))}

                        {/* Online Users */}
                        <p className="text-gray-500 text-xs font-semibold uppercase px-2 mt-4 mb-2">
                            Online — {onlineUsers.length}
                        </p>
                        {onlineUsers.map((u, i) => (
                            <div key={i} className="flex items-center gap-2 px-3 py-1 text-sm text-gray-400">
                                <span className="w-2 h-2 bg-green-400 rounded-full flex-shrink-0"></span>
                                {u.username}
                            </div>
                        ))}
                    </>
                )}

                {/* People Tab */}
                {tab === 'people' && (
                    <>
                        <p className="text-gray-500 text-xs font-semibold uppercase px-2 mb-2">All Users</p>
                        {filteredUsers.map(u => (
                            <button key={u._id}
                                onClick={() => setActiveRoom(getPrivateRoom(u._id), 'private', u, null)}
                                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${activeRoom === getPrivateRoom(u._id) ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-800'
                                    }`}>
                                <div className="relative flex-shrink-0">
                                    <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center text-white text-xs font-bold">
                                        {u.avatar
                                            ? <img src={u.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                                            : u.username[0].toUpperCase()
                                        }
                                    </div>
                                    {u.isOnline && (
                                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-gray-900"></span>
                                    )}
                                </div>
                                <div className="text-left">
                                    <p className="text-sm font-medium">{u.username}</p>
                                    <p className="text-xs text-gray-500">{u.isOnline ? 'Online' : 'Offline'}</p>
                                </div>
                            </button>
                        ))}
                    </>
                )}

                {/* Groups Tab */}
                {tab === 'groups' && (
                    <>
                        <button
                            onClick={() => setShowNewGroup(true)}
                            className="w-full flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-white text-sm font-medium transition mb-3"
                        >
                            <span>+</span> New Group
                        </button>

                        {myGroups.length > 0 && (
                            <>
                                <p className="text-gray-500 text-xs font-semibold uppercase px-2 mb-2">My Groups</p>
                                {myGroups
                                    .filter(g => g.name.toLowerCase().includes(search.toLowerCase()))
                                    .map(g => (
                                        <button key={g._id}
                                            onClick={() => setActiveRoom(`group_${g._id}`, 'group', null, g)}
                                            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${activeRoom === `group_${g._id}` ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-800'
                                                }`}>
                                            <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                                                {g.name[0].toUpperCase()}
                                            </div>
                                            <div className="text-left">
                                                <p className="text-sm font-medium">{g.name}</p>
                                                <p className="text-xs text-gray-500">{g.members?.length} members</p>
                                            </div>
                                        </button>
                                    ))}
                            </>
                        )}
                    </>
                )}
            </div>

            {/* Create Group Modal */}
            {showNewGroup && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
                    <div className="bg-gray-800 rounded-2xl p-6 w-full max-w-md">
                        <h3 className="text-white font-bold text-lg mb-4">Create Group</h3>

                        <input type="text" placeholder="Group name *"
                            value={groupName} onChange={e => setGroupName(e.target.value)}
                            className="w-full bg-gray-700 text-white rounded-lg px-4 py-3 mb-3 outline-none text-sm placeholder-gray-400"
                        />
                        <input type="text" placeholder="Description (optional)"
                            value={groupDesc} onChange={e => setGroupDesc(e.target.value)}
                            className="w-full bg-gray-700 text-white rounded-lg px-4 py-3 mb-3 outline-none text-sm placeholder-gray-400"
                        />

                        <p className="text-gray-400 text-xs mb-2">Add Members</p>
                        <div className="max-h-40 overflow-y-auto space-y-1 mb-4">
                            {allUsers.map(u => (
                                <label key={u._id} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-700 cursor-pointer">
                                    <input type="checkbox"
                                        checked={selectedMembers.includes(u._id)}
                                        onChange={e => {
                                            if (e.target.checked) setSelectedMembers([...selectedMembers, u._id]);
                                            else setSelectedMembers(selectedMembers.filter(id => id !== u._id));
                                        }}
                                        className="accent-blue-500"
                                    />
                                    <span className="text-white text-sm">{u.username}</span>
                                </label>
                            ))}
                        </div>

                        <div className="flex gap-3">
                            <button onClick={() => setShowNewGroup(false)}
                                className="flex-1 py-2 rounded-lg bg-gray-700 text-white text-sm hover:bg-gray-600 transition">
                                Cancel
                            </button>
                            <button onClick={createGroup}
                                className="flex-1 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition">
                                Create
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}