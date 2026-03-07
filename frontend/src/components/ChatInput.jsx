import { useState, useRef } from 'react';
import EmojiPicker from 'emoji-picker-react';
import useChatStore from '../store/chatStore';
import { useAuth } from '../context/AuthContext';
import socket from '../socket';
import api from '../api';
import toast from 'react-hot-toast';

export default function ChatInput({ roomKey, roomType }) {
    const { user } = useAuth();
    const { replyTo, clearReplyTo, activeRoom, activePeer, activeGroup } = useChatStore();
    const [text, setText] = useState('');
    const [showEmoji, setShowEmoji] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [typingTimer, setTypingTimer] = useState(null);
    const fileRef = useRef();

    const getSocketRoom = () => {
        if (roomType === 'private' && activePeer) {
            return [user.id, activePeer._id].sort().join('_');
        }
        if (roomType === 'group' && activeGroup) return `group_${activeGroup._id}`;
        return activeRoom;
    };

    const sendMessage = (extraData = {}) => {
        if (!text.trim() && !extraData.fileUrl) return;

        const payload = {
            roomType,
            room: roomType === 'public' ? activeRoom : getSocketRoom(),
            groupId: activeGroup?._id,
            participants: roomType === 'private' ? [user.id, activePeer?._id] : [],
            text: text.trim(),
            sender: user.id,
            senderName: user.username,
            senderAvatar: user.avatar || '',
            replyTo: replyTo?._id || null,
            replyToText: replyTo?.text || '',
            replyToSender: replyTo?.senderName || '',
            ...extraData
        };

        socket.emit('send_message', payload);
        setText('');
        clearReplyTo();
        socket.emit('stop_typing', { room: getSocketRoom() });
    };

    const handleTyping = (e) => {
        setText(e.target.value);
        socket.emit('typing', { room: getSocketRoom(), username: user.username });
        if (typingTimer) clearTimeout(typingTimer);
        setTypingTimer(setTimeout(() => {
            socket.emit('stop_typing', { room: getSocketRoom() });
        }, 1500));
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            const res = await api.post('/api/messages/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            sendMessage({
                fileUrl: res.data.fileUrl,
                fileType: res.data.fileType,
                fileName: res.data.fileName,
            });
            toast.success('File sent!');
        } catch {
            toast.error('Upload failed');
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    const addEmoji = (emojiData) => {
        setText(prev => prev + emojiData.emoji);
        setShowEmoji(false);
    };

    return (
        <div className="bg-gray-800 border-t border-gray-700 p-4">

            {/* Reply Preview */}
            {replyTo && (
                <div className="flex items-center justify-between bg-gray-700 rounded-lg px-3 py-2 mb-3">
                    <div className="flex items-center gap-2">
                        <div className="w-1 h-8 bg-blue-400 rounded"></div>
                        <div>
                            <p className="text-blue-400 text-xs font-semibold">{replyTo.senderName}</p>
                            <p className="text-gray-300 text-xs truncate max-w-xs">{replyTo.text}</p>
                        </div>
                    </div>
                    <button onClick={clearReplyTo} className="text-gray-400 hover:text-white text-lg leading-none">×</button>
                </div>
            )}

            {/* Input Row */}
            <div className="flex items-center gap-2 bg-gray-700 rounded-xl px-3 py-2">

                {/* File Upload */}
                <button
                    onClick={() => fileRef.current.click()}
                    disabled={uploading}
                    className="text-gray-400 hover:text-white transition flex-shrink-0"
                    title="Attach file"
                >
                    {uploading ? (
                        <div className="w-5 h-5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                        </svg>
                    )}
                </button>
                <input ref={fileRef} type="file" className="hidden" onChange={handleFileUpload} />

                {/* Text Input */}
                <input
                    type="text"
                    placeholder="Type a message..."
                    value={text}
                    onChange={handleTyping}
                    onKeyDown={handleKeyDown}
                    className="flex-1 bg-transparent text-white text-sm outline-none placeholder-gray-500"
                />

                {/* Emoji */}
                <div className="relative flex-shrink-0">
                    <button
                        onClick={() => setShowEmoji(!showEmoji)}
                        className="text-gray-400 hover:text-white transition"
                    >
                        😊
                    </button>
                    {showEmoji && (
                        <div className="absolute bottom-10 right-0 z-50">
                            <EmojiPicker
                                onEmojiClick={addEmoji}
                                height={350} width={300}
                                theme="dark" searchDisabled skinTonesDisabled
                            />
                        </div>
                    )}
                </div>

                {/* Send */}
                <button
                    onClick={() => sendMessage()}
                    disabled={!text.trim()}
                    className="bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white px-4 py-1.5 rounded-lg text-sm font-medium transition flex-shrink-0"
                >
                    Send
                </button>
            </div>
        </div>
    );
}