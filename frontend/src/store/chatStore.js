import { create } from 'zustand';

const useChatStore = create((set, get) => ({

    unreadCounts: {},  // { roomKey: count }

    incrementUnread: (roomKey) => set(state => ({
        unreadCounts: {
            ...state.unreadCounts,
            [roomKey]: (state.unreadCounts[roomKey] || 0) + 1
        }
    })),

    clearUnread: (roomKey) => set(state => ({
        unreadCounts: {
            ...state.unreadCounts,
            [roomKey]: 0
        }
    })),

    // Active chat
    activeRoom: null,
    activeRoomType: null, // public | private | group
    activePeer: null,     // for private chat
    activeGroup: null,     // for group chat

    // Data
    messages: {},  // { roomKey: [messages] }
    onlineUsers: [],
    allUsers: [],
    myGroups: [],
    publicGroups: [],

    // UI state
    replyTo: null,
    searchQuery: '',
    searchResults: [],
    showSearch: false,
    showProfile: null,
    showEmojiPicker: null,

    // Actions
    setActiveRoom: (room, type, peer, group) => set({
        activeRoom: room, activeRoomType: type,
        activePeer: peer, activeGroup: group,
        replyTo: null, showSearch: false, searchQuery: ''
    }),

    addMessage: (roomKey, message) => set(state => ({
        messages: {
            ...state.messages,
            [roomKey]: [...(state.messages[roomKey] || []), message]
        }
    })),

    setMessages: (roomKey, msgs) => set(state => ({
        messages: { ...state.messages, [roomKey]: msgs }
    })),

    updateReaction: (roomKey, messageId, reactions) => set(state => ({
        messages: {
            ...state.messages,
            [roomKey]: (state.messages[roomKey] || []).map(m =>
                m._id === messageId ? { ...m, reactions } : m
            )
        }
    })),

    markDeleted: (roomKey, messageId) => set(state => ({
        messages: {
            ...state.messages,
            [roomKey]: (state.messages[roomKey] || []).map(m =>
                m._id === messageId
                    ? { ...m, isDeleted: true, text: 'This message was deleted' }
                    : m
            )
        }
    })),

    setReplyTo: (msg) => set({ replyTo: msg }),
    clearReplyTo: () => set({ replyTo: null }),
    setOnlineUsers: (users) => set({ onlineUsers: users }),
    setAllUsers: (users) => set({ allUsers: users }),
    setMyGroups: (groups) => set({ myGroups: groups }),
    setPublicGroups: (groups) => set({ publicGroups: groups }),
    setSearchQuery: (q) => set({ searchQuery: q }),
    setSearchResults: (r) => set({ searchResults: r }),
    toggleSearch: () => set(s => ({ showSearch: !s.showSearch })),
    setShowProfile: (u) => set({ showProfile: u }),
    setShowEmojiPicker: (id) => set({ showEmojiPicker: id }),

    showCreateGroup: false,
    setShowCreateGroup: (val) => set({ showCreateGroup: val }),
}));

export default useChatStore;