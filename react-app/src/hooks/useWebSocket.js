import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

export const useWebSocket = (options = {}) => {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    // Prevent double connection in development (StrictMode)
    if (socketRef.current) {
      return;
    }

    // WebSocket connects through nginx reverse proxy to node backend
    // Uses window.location.origin to connect to same host (through nginx)
    const wsUrl = window.location.origin;

    // Create socket connection
    socketRef.current = io(wsUrl, {
      path: '/ws',
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
      withCredentials: true,
      transports: ['websocket', 'polling'],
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
        socketRef.current = null;
      }
    };
  }, []); // Empty dependency array - only run once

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