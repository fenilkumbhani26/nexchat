import { useState, useRef, useEffect } from 'react';
import EmojiPicker from 'emoji-picker-react';
import useChatStore from '../store/chatStore';
import { useAuth } from '../context/AuthContext';
import socket from '../socket';
import { format } from 'date-fns';
import { Smile, Reply, Trash2, Paperclip } from 'lucide-react';

export default function MessageBubble({ msg, roomKey }) {
    const { user } = useAuth();
    const { setReplyTo, showEmojiPicker, setShowEmojiPicker } = useChatStore();
    const [showActions, setShowActions] = useState(false);
    const pickerRef = useRef(null);
    const isOwn = msg.senderName === user.username;

    // Close picker on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (pickerRef.current && !pickerRef.current.contains(e.target)) {
                setShowEmojiPicker(null);
            }
        };
        if (showEmojiPicker === msg._id) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showEmojiPicker, msg._id]);

    const handleReaction = (emojiData) => {
        socket.emit('add_reaction', {
            messageId: msg._id,
            emoji: emojiData.emoji,
            userId: user.id,
            room: roomKey,
        });
        setShowEmojiPicker(null);
    };

    const handleDelete = () => {
        socket.emit('delete_message', {
            messageId: msg._id,
            room: roomKey,
            userId: user.id,
        });
        setShowActions(false);
    };

    // System message
    if (msg.system) return (
        <div className="text-center my-2">
            <span className="text-xs text-gray-500 bg-gray-800 px-3 py-1 rounded-full">
                {msg.text}
            </span>
        </div>
    );

    // Deleted message
    if (msg.isDeleted) return (
        <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} my-1`}>
            <p className="text-xs text-gray-500 italic px-4 py-2 bg-gray-800 rounded-2xl">
                This message was deleted
            </p>
        </div>
    );

    return (
        <div
            className={`flex ${isOwn ? 'justify-end' : 'justify-start'} my-1 group`}
            onMouseEnter={() => setShowActions(true)}
            onMouseLeave={() => setShowActions(false)}
        >
            <div className={`flex flex-col max-w-xs lg:max-w-md ${isOwn ? 'items-end' : 'items-start'}`}>

                {/* Sender name */}
                {!isOwn && (
                    <span className="text-xs text-gray-400 mb-1 px-1">{msg.senderName}</span>
                )}

                {/* Reply preview */}
                {msg.replyTo && (
                    <div className="px-3 py-1 rounded-lg mb-1 text-xs border-l-2 border-blue-400 bg-gray-700 text-gray-300 max-w-full">
                        <p className="font-semibold text-blue-400">{msg.replyToSender}</p>
                        <p className="truncate">{msg.replyToText}</p>
                    </div>
                )}

                {/* Bubble + actions wrapper — relative for emoji picker */}
                <div className="relative">
                    <div className={`px-4 py-2 rounded-2xl text-sm ${isOwn
                        ? 'bg-blue-600 text-white rounded-br-sm'
                        : 'bg-gray-700 text-gray-100 rounded-bl-sm'
                        }`}>
                        {/* Image */}
                        {msg.fileType === 'image' && (
                            <img
                                src={msg.fileUrl}
                                alt="shared"
                                className="max-w-xs rounded-lg mb-1 cursor-pointer"
                                onClick={() => window.open(msg.fileUrl, '_blank')}
                            />
                        )}

                        {/* File */}
                        {msg.fileType === 'file' && (
                            <a
                                href={msg.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-2 bg-black bg-opacity-20 px-3 py-2 rounded-lg mb-1 hover:bg-opacity-30"
                            >
                                <Paperclip className="w-4 h-4" />
                                <span className="text-xs underline truncate max-w-xs">{msg.fileName}</span>
                            </a>
                        )}

                        {/* Text */}
                        {msg.text && <p className="break-words">{msg.text}</p>}
                    </div>

                    {/* Action buttons on hover */}
                    {showActions && !msg.isDeleted && (
                        <div className={`absolute top-0 ${isOwn ? 'right-full mr-2' : 'left-full ml-2'} flex items-center gap-1 bg-gray-800 rounded-lg px-2 py-1 shadow-lg z-10`}>
                            <button
                                onClick={() => setReplyTo(msg)}
                                className="text-gray-400 hover:text-white p-1 transition"
                                title="Reply"
                            >
                                <Reply className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => setShowEmojiPicker(showEmojiPicker === msg._id ? null : msg._id)}
                                className="text-gray-400 hover:text-white p-1 transition"
                                title="React"
                            >
                                <Smile className="w-4 h-4" />
                            </button>
                            {isOwn && (
                                <button
                                    onClick={handleDelete}
                                    className="text-red-400 hover:text-red-300 p-1 transition"
                                    title="Delete"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    )}

                    {/* Emoji Picker — fixed position to avoid overflow */}
                    {showEmojiPicker === msg._id && (
                        <div
                            ref={pickerRef}
                            className={`fixed z-50 bottom-24 ${isOwn ? 'right-4' : 'left-80'}`}
                            style={{ filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.5))' }}
                        >
                            <EmojiPicker
                                onEmojiClick={handleReaction}
                                height={380}
                                width={300}
                                theme="dark"
                                searchDisabled={false}
                                skinTonesDisabled
                            />
                        </div>
                    )}
                </div>

                {/* Reactions */}
                {msg.reactions?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                        {msg.reactions.map((r, i) => (
                            <button
                                key={i}
                                onClick={() => handleReaction({ emoji: r.emoji })}
                                className="flex items-center gap-1 bg-gray-700 hover:bg-gray-600 rounded-full px-2 py-0.5 text-xs transition"
                            >
                                <span>{r.emoji}</span>
                                <span className="text-gray-300">{r.users.length}</span>
                            </button>
                        ))}
                    </div>
                )}

                {/* Time */}
                <span className="text-xs text-gray-500 mt-1 px-1">
                    {msg.createdAt ? format(new Date(msg.createdAt), 'hh:mm a') : ''}
                </span>
            </div>
        </div>
    );
}