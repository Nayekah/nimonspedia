import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';

/**
 * Custom hook untuk Auction WebSocket connection
 * Memanfaatkan Socket.io client dengan namespace /auction
 * 
 * Features:
 * - Auto-connect dengan session cookie
 * - Auto-reconnect dengan exponential backoff (FASE 4.4)
 * - Event handlers untuk bid updates, auction ended, countdown sync
 * - Connection status indicator
 * 
 * @param {number} auctionId - ID auction untuk join room
 * @returns {Object} { socket, connected, reconnecting, placeBid, stopAuction, joinAuction, leaveAuction }
 */
export const useAuctionSocket = (auctionId) => {
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);

  useEffect(() => {
    // Get WebSocket URL from environment atau fallback to current origin
    const wsUrl = import.meta.env.VITE_NODE_BACKEND_URL || 'http://localhost:3000';
    
    console.log('[useAuctionSocket] Connecting to:', wsUrl + '/auction');

    // Create socket connection ke namespace /auction
    socketRef.current = io(wsUrl + '/auction', {
      withCredentials: true, // Send session cookie untuk authentication
      transports: ['websocket', 'polling'],
      reconnection: false, // We handle reconnection manually untuk better control
    });

    const socket = socketRef.current;

    // ========================================
    // CONNECTION EVENT HANDLERS
    // ========================================
    
    socket.on('connect', () => {
      console.log('[useAuctionSocket] ✓ Connected:', socket.id);
      setConnected(true);
      setReconnecting(false);
      setReconnectAttempts(0);

      // Auto-join auction room jika auctionId provided
      if (auctionId) {
        socket.emit('join_auction', { auction_id: auctionId });
      }
    });

    socket.on('disconnect', (reason) => {
      console.log('[useAuctionSocket] Disconnected:', reason);
      setConnected(false);

      // Auto-reconnect dengan exponential backoff (FASE 4.4)
      if (reason !== 'io client disconnect') {
        // Server disconnect atau network issue → attempt reconnect
        attemptReconnect();
      }
    });

    socket.on('connect_error', (error) => {
      console.error('[useAuctionSocket] Connection error:', error.message);
      setConnected(false);
      
      // Attempt reconnect on connection error
      attemptReconnect();
    });

    // ========================================
    // AUCTION-SPECIFIC EVENTS
    // ========================================

    socket.on('joined_auction', (data) => {
      console.log('[useAuctionSocket] Joined auction room:', data);
    });

    socket.on('error', (data) => {
      console.error('[useAuctionSocket] Server error:', data.message);
    });

    // Cleanup on unmount
    return () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (socket) {
        socket.disconnect();
      }
    };
  }, [auctionId]);

  /**
   * Attempt reconnect dengan exponential backoff
   * FASE 4.4: Auto-Reconnect Implementation
   */
  const attemptReconnect = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
    }

    setReconnecting(true);
    
    // Exponential backoff: 1s, 2s, 4s, 8s, max 30s
    const delay = Math.min(30000, 1000 * Math.pow(2, reconnectAttempts));
    
    console.log(`[useAuctionSocket] Reconnecting in ${delay}ms (attempt ${reconnectAttempts + 1})...`);

    reconnectTimerRef.current = setTimeout(() => {
      if (socketRef.current && !socketRef.current.connected) {
        setReconnectAttempts(prev => prev + 1);
        socketRef.current.connect();
      }
    }, delay);
  }, [reconnectAttempts]);

  /**
   * Join auction room manually
   * @param {number} id - Auction ID
   */
  const joinAuction = useCallback((id) => {
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit('join_auction', { auction_id: id });
    } else {
      console.warn('[useAuctionSocket] Cannot join: socket not connected');
    }
  }, []);

  /**
   * Leave auction room
   * @param {number} id - Auction ID
   */
  const leaveAuction = useCallback((id) => {
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit('leave_auction', { auction_id: id });
    }
  }, []);

  /**
   * Place bid on auction
   * @param {number} id - Auction ID
   * @param {number} amount - Bid amount
   * @returns {Promise} - Resolves when bid is processed
   */
  const placeBid = useCallback((id, amount) => {
    return new Promise((resolve, reject) => {
      if (!socketRef.current || !socketRef.current.connected) {
        reject(new Error('Socket not connected'));
        return;
      }

      // Emit place_bid event
      socketRef.current.emit('place_bid', {
        auction_id: id,
        bid_amount: amount
      });

      // Listen for success or error (one-time listeners)
      const handleBidUpdate = (data) => {
        if (data.bid_amount === amount) {
          socketRef.current.off('bid_error', handleBidError);
          resolve(data);
        }
      };

      const handleBidError = (error) => {
        socketRef.current.off('bid_update', handleBidUpdate);
        reject(new Error(error.message));
      };

      socketRef.current.once('bid_update', handleBidUpdate);
      socketRef.current.once('bid_error', handleBidError);

      // Timeout after 10 seconds
      setTimeout(() => {
        socketRef.current.off('bid_update', handleBidUpdate);
        socketRef.current.off('bid_error', handleBidError);
        reject(new Error('Bid request timeout'));
      }, 10000);
    });
  }, []);

  /**
   * Stop auction (seller only)
   * @param {number} id - Auction ID
   * @returns {Promise}
   */
  const stopAuction = useCallback((id) => {
    return new Promise((resolve, reject) => {
      if (!socketRef.current || !socketRef.current.connected) {
        reject(new Error('Socket not connected'));
        return;
      }

      socketRef.current.emit('stop_auction', { auction_id: id });

      const handleEnded = (data) => {
        socketRef.current.off('error', handleError);
        resolve(data);
      };

      const handleError = (error) => {
        socketRef.current.off('auction_ended', handleEnded);
        reject(new Error(error.message));
      };

      socketRef.current.once('auction_ended', handleEnded);
      socketRef.current.once('error', handleError);

      setTimeout(() => {
        socketRef.current.off('auction_ended', handleEnded);
        socketRef.current.off('error', handleError);
        reject(new Error('Stop auction request timeout'));
      }, 10000);
    });
  }, []);

  /**
   * Subscribe to bid updates
   * @param {Function} callback - Callback function
   */
  const onBidUpdate = useCallback((callback) => {
    if (socketRef.current) {
      socketRef.current.on('bid_update', callback);
      return () => socketRef.current.off('bid_update', callback);
    }
  }, []);

  /**
   * Subscribe to auction ended
   * @param {Function} callback - Callback function
   */
  const onAuctionEnded = useCallback((callback) => {
    if (socketRef.current) {
      socketRef.current.on('auction_ended', callback);
      return () => socketRef.current.off('auction_ended', callback);
    }
  }, []);

  /**
   * Subscribe to countdown updates
   * @param {Function} callback - Callback function
   */
  const onCountdownUpdate = useCallback((callback) => {
    if (socketRef.current) {
      socketRef.current.on('countdown_sync', callback);
      socketRef.current.on('countdown_reset', callback);
      return () => {
        socketRef.current.off('countdown_sync', callback);
        socketRef.current.off('countdown_reset', callback);
      };
    }
  }, []);

  /**
   * Subscribe to errors
   * @param {Function} callback - Callback function
   */
  const onError = useCallback((callback) => {
    if (socketRef.current) {
      socketRef.current.on('bid_error', callback);
      socketRef.current.on('error', callback);
      return () => {
        socketRef.current.off('bid_error', callback);
        socketRef.current.off('error', callback);
      };
    }
  }, []);

  return {
    socket: socketRef.current,
    connected,
    reconnecting,
    reconnectAttempts,
    joinAuction,
    leaveAuction,
    placeBid,
    stopAuction,
    onBidUpdate,
    onAuctionEnded,
    onCountdownUpdate,
    onError
  };
};
