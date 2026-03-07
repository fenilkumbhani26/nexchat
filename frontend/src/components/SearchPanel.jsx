import { useState, useRef, useEffect } from 'react';
import api from '../api';
import { format, isToday, isYesterday } from 'date-fns';

export default function SearchPanel({ roomKey, onClose }) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const inputRef = useRef(null);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const handleSearch = async (q) => {
        if (!q.trim()) { setResults([]); return; }
        setLoading(true);
        try {
            const res = await api.get('/api/messages/search', {
                params: { q, room: roomKey }
            });
            setResults(res.data);
        } catch {
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        setQuery(e.target.value);
        handleSearch(e.target.value);
    };

    const getDateLabel = (dateStr) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        if (isToday(d)) return 'Today';
        if (isYesterday(d)) return 'Yesterday';
        return format(d, 'EEEE'); // Monday, Tuesday...
    };

    const highlightText = (text, query) => {
        if (!query || !text) return text;
        const parts = text.split(new RegExp(`(${query})`, 'gi'));
        return parts.map((part, i) =>
            part.toLowerCase() === query.toLowerCase()
                ? <span key={i} className="text-green-400 font-semibold">{part}</span>
                : part
        );
    };

    return (
        <>
            {/* Overlay mobile */}
            <div className="fixed inset-0 bg-black bg-opacity-40 z-30 lg:hidden" onClick={onClose} />

            {/* Panel */}
            <div
                className="fixed right-0 top-0 h-full w-80 bg-gray-900 border-l border-gray-800 z-40 flex flex-col shadow-2xl"
                style={{ animation: 'slideInRight 0.22s ease-out' }}
            >
                {/* Header */}
                <div className="bg-gray-800 border-b border-gray-700 flex-shrink-0">
                    <div className="flex items-center gap-3 px-3 py-3">
                        <button onClick={onClose}
                            className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-gray-700 transition flex-shrink-0">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                        </button>
                        <h2 className="text-white font-semibold text-base">Search messages</h2>
                    </div>

                    {/* Search input */}
                    <div className="px-3 pb-3">
                        <div className="flex items-center gap-2 bg-gray-700 rounded-xl px-3 py-2.5">
                            {/* Calendar icon (like WhatsApp) */}
                            <svg className="w-4 h-4 text-gray-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                ref={inputRef}
                                type="text"
                                placeholder="Search..."
                                value={query}
                                onChange={handleChange}
                                className="flex-1 bg-transparent text-white text-sm outline-none placeholder-gray-500"
                            />
                            {query && (
                                <button onClick={() => { setQuery(''); setResults([]); }}
                                    className="text-gray-500 hover:text-gray-300 transition flex-shrink-0">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Results */}
                <div className="flex-1 overflow-y-auto scrollbar-hide">
                    {loading && (
                        <div className="flex justify-center py-8">
                            <div className="w-5 h-5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
                        </div>
                    )}

                    {!loading && query && results.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-48 text-center px-4">
                            <p className="text-4xl mb-3">🔍</p>
                            <p className="text-gray-400 text-sm font-medium">No results found</p>
                            <p className="text-gray-600 text-xs mt-1">Try a different search term</p>
                        </div>
                    )}

                    {!loading && !query && (
                        <div className="flex flex-col items-center justify-center h-48 text-center px-4">
                            <p className="text-3xl mb-3">💬</p>
                            <p className="text-gray-500 text-sm">Search for messages in this chat</p>
                        </div>
                    )}

                    {/* Result items */}
                    {results.map((msg, i) => (
                        <div key={msg._id || i}
                            className="px-4 py-3 border-b border-gray-800 hover:bg-gray-800 transition cursor-pointer">
                            {/* Date label */}
                            <p className="text-gray-500 text-xs mb-1 font-medium">
                                {getDateLabel(msg.createdAt)}
                            </p>
                            {/* Sender + message */}
                            <p className="text-blue-400 text-xs font-semibold mb-0.5">{msg.senderName}</p>
                            <p className="text-gray-300 text-sm leading-relaxed">
                                {highlightText(msg.text, query)}
                            </p>
                            {/* Time */}
                            <p className="text-gray-600 text-xs mt-1">
                                {msg.createdAt ? format(new Date(msg.createdAt), 'hh:mm a') : ''}
                            </p>
                        </div>
                    ))}

                    {results.length > 0 && (
                        <p className="text-gray-600 text-xs text-center py-4">
                            {results.length} result{results.length !== 1 ? 's' : ''} found
                        </p>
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