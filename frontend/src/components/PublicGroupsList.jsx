import { useEffect, useState } from 'react';
import api from '../api';
import toast from 'react-hot-toast';

export default function PublicGroupsList({ onJoin }) {
    const [publicGroups, setPublicGroups] = useState([]);
    const [loading, setLoading] = useState(false);
    const [joining, setJoining] = useState(null);

    useEffect(() => {
        fetchPublicGroups();
    }, []);

    const fetchPublicGroups = async () => {
        setLoading(true);
        try {
            const res = await api.get('/api/groups/public');
            setPublicGroups(res.data);
        } catch {
        } finally {
            setLoading(false);
        }
    };

    const joinGroup = async (group) => {
        setJoining(group._id);
        try {
            await api.post(`/api/groups/${group._id}/join`);
            toast.success(`Joined ${group.name}! 🎉`);
            setPublicGroups(prev => prev.filter(g => g._id !== group._id));
            onJoin(group);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to join');
        } finally {
            setJoining(null);
        }
    };

    if (loading) return (
        <div className="flex justify-center py-6">
            <div className="w-5 h-5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
        </div>
    );

    if (publicGroups.length === 0) return null;

    return (
        <div className="mt-3">
            <p className="text-gray-600 text-xs font-semibold uppercase tracking-wider px-3 py-2">
                🌐 Discover ({publicGroups.length})
            </p>
            {publicGroups.map(g => (
                <div key={g._id}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-800 transition">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-green-600 to-teal-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow">
                        {g.name[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-medium truncate">{g.name}</p>
                        <p className="text-gray-500 text-xs">
                            {g.members?.length} members
                            {g.description ? ` · ${g.description}` : ''}
                        </p>
                    </div>
                    <button
                        onClick={() => joinGroup(g)}
                        disabled={joining === g._id}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs px-3 py-1.5 rounded-lg font-medium transition flex-shrink-0"
                    >
                        {joining === g._id ? '...' : 'Join'}
                    </button>
                </div>
            ))}
        </div>
    );
}