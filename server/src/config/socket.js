const { Server } = require('socket.io');

let io;

/**
 * Initialize Socket.io server.
 * (SRS-53) Uses Socket.io to push real-time notifications to active sessions.
 */
const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_ORIGIN,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Socket connected: ${socket.id}`);

    // Join a private room for the authenticated user (keyed by userId)
    // Accepts both 'join' (legacy) and 'join_user_room' (standardized)
    const joinRoom = (userId) => {
      if (!userId) return;
      socket.join(userId);
      console.log(`👤 User ${userId} joined their private room`);
    };

    socket.on('join', joinRoom);
    socket.on('join_user_room', joinRoom);

    socket.on('disconnect', () => {
      console.log(`🔌 Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

/**
 * Returns the initialized Socket.io instance for use in controllers.
 */
const getIO = () => {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
};

module.exports = { initSocket, getIO };
