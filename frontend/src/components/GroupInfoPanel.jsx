import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useChatStore from '../store/chatStore';
import api from '../api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export default function GroupInfoPanel({ group, onClose }) {
    const { user } = useAuth();
    const { allUsers, myGroups, setMyGroups, setActiveRoom } = useChatStore();

    const [leaving, setLeaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [showAddMember, setShowAddMember] = useState(false);
    const [addingId, setAddingId] = useState(null);
    const [editingDesc, setEditingDesc] = useState(false);
    const [descValue, setDescValue] = useState(group?.description || '');
    const [savingDesc, setSavingDesc] = useState(false);

    if (!group) return null;

    // ── Resolve members (populated or ID) ──
    const memberDetails = (group.members || []).map(m => {
        const memberId = m.user?._id || m.user;
        const role = m.role || 'member';
        if (m.user && typeof m.user === 'object' && m.user.username)
            return { ...m.user, role };
        const found = allUsers.find(u => u._id === memberId || u._id === memberId?.toString());
        if (!found && (memberId === user.id || memberId?.toString() === user.id))
            return { _id: user.id, username: user.username, avatar: user.avatar, isOnline: true, role };
        return found ? { ...found, role } : { _id: memberId, username: '...', role };
    });

    const isAdmin = memberDetails.some(m => m._id === user.id && m.role === 'admin');
    const nonMembers = allUsers.filter(u => !memberDetails.some(m => m._id === u._id));

    const createdAt = group.createdAt
        ? format(new Date(group.createdAt), "d/M/yyyy 'at' hh:mm a")
        : null;

    const createdByMe = group.createdBy === user.id ||
        group.createdBy?._id === user.id ||
        group.createdBy?.toString() === user.id;

    const addMember = async (userId) => {
        setAddingId(userId);
        try {
            const res = await api.post(`/api/groups/${group._id}/add-member`, { userId });
            setMyGroups(myGroups.map(g => g._id === group._id ? { ...g, members: res.data.members } : g));
            toast.success('Member added!');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to add');
        } finally {
            setAddingId(null);
        }
    };

    const removeMember = async (memberId) => {
        if (!window.confirm('Remove this member?')) return;
        try {
            const res = await api.post(`/api/groups/${group._id}/remove-member`, { userId: memberId });
            setMyGroups(myGroups.map(g => g._id === group._id ? { ...g, members: res.data.members } : g));
            toast.success('Member removed');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed');
        }
    };

    const saveDescription = async () => {
        setSavingDesc(true);
        try {
            await api.put(`/api/groups/${group._id}/description`, { description: descValue });
            setMyGroups(myGroups.map(g => g._id === group._id ? { ...g, description: descValue } : g));
            setEditingDesc(false);
            toast.success('Description updated');
        } catch {
            toast.error('Failed to update');
        } finally {
            setSavingDesc(false);
        }
    };

    const leaveGroup = async () => {
        if (!window.confirm(`Leave "${group.name}"?`)) return;
        setLeaving(true);
        try {
            await api.post(`/api/groups/${group._id}/leave`);
            setMyGroups(myGroups.filter(g => g._id !== group._id));
            setActiveRoom(null, null, null, null);
            toast.success('Left group');
            onClose();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed');
        } finally {
            setLeaving(false);
        }
    };

    const deleteGroup = async () => {
        if (!window.confirm(`Delete "${group.name}" permanently?`)) return;
        setDeleting(true);
        try {
            await api.delete(`/api/groups/${group._id}`);
            setMyGroups(myGroups.filter(g => g._id !== group._id));
            setActiveRoom(null, null, null, null);
            toast.success('Group deleted');
            onClose();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed');
        } finally {
            setDeleting(false);
        }
    };

    return (
        <>
            {/* Mobile overlay */}
            <div className="fixed inset-0 bg-black bg-opacity-40 z-30 lg:hidden" onClick={onClose} />

            {/* Panel */}
            <div
                className="fixed right-0 top-0 h-full w-80 bg-gray-900 border-l border-gray-800 z-40 flex flex-col shadow-2xl overflow-hidden"
                style={{ animation: 'slideInRight 0.22s ease-out' }}
            >
                {/* ── Top Header ── */}
                <div className="bg-gray-800 px-4 py-3 flex items-center gap-3 border-b border-gray-700 flex-shrink-0">
                    <button onClick={onClose}
                        className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-gray-700 transition">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                    <h2 className="text-white font-semibold text-base">Group info</h2>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto scrollbar-hide">

                    {/* ── Avatar + Name section ── */}
                    <div className="flex flex-col items-center pt-8 pb-6 px-4 bg-gray-900 border-b border-gray-800">
                        {/* Group Avatar */}
                        <div className="relative mb-4">
                            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-purple-800 flex items-center justify-center text-white text-4xl font-bold shadow-xl">
                                {group.name[0].toUpperCase()}
                            </div>
                        </div>

                        {/* Name + edit */}
                        <div className="flex items-center gap-2">
                            <h3 className="text-white font-bold text-xl text-center">{group.name}</h3>
                        </div>

                        {/* Group · members */}
                        <p className="text-gray-400 text-sm mt-1">
                            Group ·{' '}
                            <span className="text-green-400 font-medium">
                                {memberDetails.length} member{memberDetails.length !== 1 ? 's' : ''}
                            </span>
                        </p>

                        {/* Public/Private badge */}
                        <span className={`mt-2 px-3 py-0.5 rounded-full text-xs font-medium ${group.isPublic
                            ? 'text-blue-400 bg-blue-500 bg-opacity-10 border border-blue-500 border-opacity-20'
                            : 'text-purple-400 bg-purple-500 bg-opacity-10 border border-purple-500 border-opacity-20'
                            }`}>
                            {group.isPublic ? '🌐 Public' : '🔒 Private'}
                        </span>
                    </div>

                    {/* ── Add / Search buttons (WhatsApp style) ── */}
                    {isAdmin && (
                        <div className="px-4 py-4 border-b border-gray-800">
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowAddMember(v => !v)}
                                    className={`flex-1 flex flex-col items-center gap-1.5 py-3 rounded-xl border transition ${showAddMember
                                        ? 'bg-green-600 bg-opacity-20 border-green-500 border-opacity-40 text-green-400'
                                        : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-750 hover:border-gray-600'
                                        }`}
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                                    </svg>
                                    <span className="text-xs font-medium">Add</span>
                                </button>
                                <button className="flex-1 flex flex-col items-center gap-1.5 py-3 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-750 transition">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                    <span className="text-xs font-medium">Search</span>
                                </button>
                            </div>

                            {/* Add member dropdown */}
                            {showAddMember && (
                                <div className="mt-3 bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                                    <p className="text-gray-500 text-xs px-3 pt-2 pb-1 font-semibold uppercase">Add to group</p>
                                    {nonMembers.length === 0 ? (
                                        <p className="text-gray-500 text-sm text-center py-4">All users are members</p>
                                    ) : (
                                        nonMembers.map(u => (
                                            <div key={u._id}
                                                className="flex items-center gap-3 px-3 py-2.5 hover:bg-gray-700 transition border-t border-gray-700">
                                                <div className="relative flex-shrink-0">
                                                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-gray-600 to-gray-700 flex items-center justify-center text-white text-xs font-bold">
                                                        {u.avatar
                                                            ? <img src={u.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                                                            : u.username[0].toUpperCase()
                                                        }
                                                    </div>
                                                    <span className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-gray-800 ${u.isOnline ? 'bg-green-400' : 'bg-gray-600'}`}></span>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-white text-sm font-medium">{u.username}</p>
                                                    <p className={`text-xs ${u.isOnline ? 'text-green-400' : 'text-gray-500'}`}>
                                                        {u.isOnline ? 'Online' : 'Offline'}
                                                    </p>
                                                </div>
                                                <button
                                                    onClick={() => addMember(u._id)}
                                                    disabled={addingId === u._id}
                                                    className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-xs px-3 py-1.5 rounded-lg font-medium transition"
                                                >
                                                    {addingId === u._id ? '...' : 'Add'}
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── Description ── */}
                    <div className="px-4 py-4 border-b border-gray-800">
                        {editingDesc ? (
                            <div>
                                <p className="text-green-400 text-xs font-semibold mb-2">Description</p>
                                <textarea
                                    value={descValue}
                                    onChange={e => setDescValue(e.target.value)}
                                    rows={3}
                                    className="w-full bg-transparent text-white text-sm outline-none border-b border-green-500 resize-none pb-1"
                                    placeholder="Add group description..."
                                    autoFocus
                                />
                                <div className="flex justify-end gap-2 mt-2">
                                    <button onClick={() => setEditingDesc(false)}
                                        className="text-gray-400 hover:text-white text-xs px-3 py-1.5 rounded-lg hover:bg-gray-700 transition">
                                        Cancel
                                    </button>
                                    <button onClick={saveDescription} disabled={savingDesc}
                                        className="bg-green-600 hover:bg-green-700 text-white text-xs px-4 py-1.5 rounded-lg transition disabled:opacity-50 font-medium">
                                        {savingDesc ? 'Saving...' : 'Save'}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    {group.description ? (
                                        <>
                                            <p className="text-gray-400 text-xs mb-1">Description</p>
                                            <p className="text-gray-200 text-sm">{group.description}</p>
                                        </>
                                    ) : (
                                        <button
                                            onClick={() => isAdmin && setEditingDesc(true)}
                                            className={`text-sm ${isAdmin ? 'text-green-400 hover:text-green-300 cursor-pointer' : 'text-gray-500 cursor-default'}`}
                                        >
                                            {isAdmin ? 'Add group description' : 'No description'}
                                        </button>
                                    )}
                                </div>
                                {isAdmin && (
                                    <button
                                        onClick={() => setEditingDesc(true)}
                                        className="text-gray-500 hover:text-gray-300 p-1 rounded transition flex-shrink-0"
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                        </svg>
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* ── Created by ── */}
                    {createdAt && (
                        <div className="px-4 py-3 border-b border-gray-800">
                            <p className="text-gray-500 text-xs">
                                Group created by {createdByMe ? 'you' : (group.createdBy?.username || 'unknown')}, on {createdAt}
                            </p>
                        </div>
                    )}

                    {/* ── Members List ── */}
                    <div className="px-4 pt-4 pb-2">
                        <p className="text-gray-400 text-xs font-semibold uppercase mb-3 flex items-center justify-between">
                            <span>{memberDetails.length} members</span>
                        </p>
                        <div className="space-y-0.5">
                            {memberDetails.map(m => (
                                <div key={m._id}
                                    className="flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-gray-800 transition group cursor-pointer">
                                    <div className="relative flex-shrink-0">
                                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-gray-600 to-gray-700 flex items-center justify-center text-white text-sm font-bold shadow">
                                            {m.avatar
                                                ? <img src={m.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                                                : m.username[0]?.toUpperCase()
                                            }
                                        </div>
                                        <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-gray-900 ${m.isOnline ? 'bg-green-400' : 'bg-gray-600'}`}></span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-white text-sm font-medium flex items-center gap-1">
                                            {m.username}
                                            {m._id === user.id && <span className="text-gray-500 text-xs font-normal">(You)</span>}
                                        </p>
                                        <p className={`text-xs ${m.isOnline ? 'text-green-400' : 'text-gray-500'}`}>
                                            {m.isOnline ? 'Online' : 'Offline'}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                        {m.role === 'admin' && (
                                            <span className="text-xs text-green-400 font-medium">
                                                Group admin
                                            </span>
                                        )}
                                        {isAdmin && m._id !== user.id && m.role !== 'admin' && (
                                            <button
                                                onClick={() => removeMember(m._id)}
                                                className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-full bg-red-500 bg-opacity-20 hover:bg-opacity-40 text-red-400 flex items-center justify-center text-xs transition"
                                            >
                                                ✕
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* ── Footer ── */}
                <div className="border-t border-gray-800 flex-shrink-0">
                    {!isAdmin ? (
                        <button
                            onClick={leaveGroup}
                            disabled={leaving}
                            className="w-full flex items-center gap-3 px-5 py-4 text-red-400 hover:bg-gray-800 transition disabled:opacity-50"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            <span className="text-sm font-medium">
                                {leaving ? 'Leaving...' : 'Exit group'}
                            </span>
                        </button>
                    ) : (
                        <button
                            onClick={deleteGroup}
                            disabled={deleting}
                            className="w-full flex items-center gap-3 px-5 py-4 text-red-400 hover:bg-gray-800 transition disabled:opacity-50"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            <span className="text-sm font-medium">
                                {deleting ? 'Deleting...' : 'Delete group'}
                            </span>
                        </button>
                    )}
                </div>
            </div>

            <style>{`
                @keyframes slideInRight {
                    from { transform: translateX(100%); opacity: 0; }
                    to   { transform: translateX(0);    opacity: 1; }
                }
            `}</style>
        </>
    );
}