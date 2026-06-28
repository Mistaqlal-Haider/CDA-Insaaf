import { io } from 'socket.io-client';

let socket = null;

/**
 * Initialize Socket.io connection and join user's private room.
 * SRS-53: real-time push without page reload
 */
export const connectSocket = (userId) => {
  if (socket?.connected) return socket;

  socket = io(import.meta.env.VITE_SOCKET_URL, {
    withCredentials: true,
    autoConnect: true,
  });

  socket.on('connect', () => {
    console.log('🔌 Socket connected:', socket.id);
    socket.emit('join', userId);
  });

  socket.on('disconnect', () => {
    console.log('🔌 Socket disconnected');
  });

  // SRS-26: Server signals account blocked/inactive
  socket.on('session_terminated', (data) => {
    localStorage.removeItem('cda_token');
    alert(data.message);
    window.location.href = '/login';
  });

  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
