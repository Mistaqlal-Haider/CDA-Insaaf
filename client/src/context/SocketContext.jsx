import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { getSocket, connectSocket, disconnectSocket } from '../api/socket';
import useAuthStore from '../store/authStore';

/**
 * SocketContext — CDA-Insaaf
 *
 * Provides a globally accessible socket instance via React Context.
 * Manages the full lifecycle: connect on auth, join private room,
 * handle reconnection, and clean up on logout/unmount.
 *
 * Usage:
 *   const { socket, isConnected } = useSocketContext();
 */

const SocketContext = createContext({ socket: null, isConnected: false });

export function SocketProvider({ children }) {
  const { user } = useAuthStore();
  const [isConnected, setIsConnected] = useState(false);
  // Keep a stable ref to the current socket so cleanup always targets the right instance
  const socketRef = useRef(null);

  useEffect(() => {
    // Only connect when a user is authenticated
    if (!user?._id) {
      // If user logs out, make sure socket is cleaned up
      if (socketRef.current) {
        disconnectSocket();
        socketRef.current = null;
        setIsConnected(false);
      }
      return;
    }

    // connectSocket is idempotent — returns the existing socket if already connected
    const sock = connectSocket(user._id);
    socketRef.current = sock;

    const onConnect = () => {
      setIsConnected(true);
      // Re-join private room after a reconnect (socket.io auto-reconnect loses room membership)
      sock.emit('join_user_room', user._id);
      sock.emit('join', user._id); // legacy alias — belt-and-suspenders
      console.log(`✅ SocketContext: connected & joined room for ${user._id}`);
    };

    const onDisconnect = (reason) => {
      setIsConnected(false);
      console.warn(`⚠️ SocketContext: disconnected — ${reason}`);
    };

    // If already connected before this effect ran (e.g., authStore.login() fired first)
    if (sock.connected) {
      onConnect();
    }

    sock.on('connect', onConnect);
    sock.on('disconnect', onDisconnect);

    // ── Cleanup ────────────────────────────────────────────────────────────────
    // Remove only OUR listeners — other components' listeners remain intact
    return () => {
      sock.off('connect', onConnect);
      sock.off('disconnect', onDisconnect);
    };
  }, [user?._id]); // Re-run only when the authenticated user identity changes

  return (
    <SocketContext.Provider value={{ socket: socketRef.current, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}

/**
 * useSocketContext — consume the socket anywhere in the component tree.
 *
 * Example:
 *   const { socket, isConnected } = useSocketContext();
 *   useEffect(() => {
 *     if (!socket) return;
 *     socket.on('ticket_update', handler);
 *     return () => socket.off('ticket_update', handler);
 *   }, [socket]);
 */
export function useSocketContext() {
  return useContext(SocketContext);
}
