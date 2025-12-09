import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

export const useWebSocket = (url, options = {}) => {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    // WebSocket connects to Node.js backend
    // In dev: use localhost:3000 (Node.js server port from .env)
    // In production: will be proxied by nginx
    const wsUrl = url || import.meta.env.VITE_WS_URL || 'http://localhost:3000';
    
    // Create socket connection
    socketRef.current = io(wsUrl, {
      path: '/socket.io', // Default Socket.io path
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
      withCredentials: true, // Send cookies for session verification
      ...options,
    });

    const socket = socketRef.current;

    // Connection event handlers
    socket.on('connect', () => {
      console.log('WebSocket connected');
      setIsConnected(true);
    });

    socket.on('disconnect', () => {
      console.log('WebSocket disconnected');
      setIsConnected(false);
    });

    socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
      setIsConnected(false);
    });

    // Cleanup on unmount
    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, [url, options]);

  return {
    socket: socketRef.current,
    isConnected,
  };
};

export const useSocketEvent = (socket, event, handler) => {
  useEffect(() => {
    if (!socket || !event || !handler) return;

    socket.on(event, handler);

    return () => {
      socket.off(event, handler);
    };
  }, [socket, event, handler]);
};

export const useSocketEmit = (socket) => {
  return (event, data) => {
    if (socket && socket.connected) {
      socket.emit(event, data);
    } else {
      console.warn('Socket not connected. Cannot emit event:', event);
    }
  };
};