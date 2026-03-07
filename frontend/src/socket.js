import { io } from 'socket.io-client';

const socket = io(import.meta.env.VITE_SERVER_URL || 'https://q6zrjj16-5000.uks1.devtunnels.ms', {
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
});

export default socket;