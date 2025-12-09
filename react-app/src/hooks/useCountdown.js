import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Custom hook untuk countdown timer
 * Support client-side countdown dengan server sync
 * 
 * Features:
 * - Client-side countdown (update setiap detik)
 * - Server sync untuk koreksi drift
 * - Reset countdown (saat bid baru)
 * - Auto-trigger onEnd callback saat countdown habis
 * - Format time helper (MM:SS)
 * 
 * @param {number} initialSeconds - Initial countdown in seconds
 * @param {Function} onEnd - Callback saat countdown mencapai 0
 * @returns {Object} { remainingSeconds, formattedTime, reset, sync, isExpired }
 */
export const useCountdown = (initialSeconds = 0, onEnd = null) => {
  const [remainingSeconds, setRemainingSeconds] = useState(initialSeconds);
  const [isExpired, setIsExpired] = useState(false);
  const intervalRef = useRef(null);
  const lastSyncRef = useRef(Date.now());
  const onEndRef = useRef(onEnd);

  // Update onEnd ref when it changes
  useEffect(() => {
    onEndRef.current = onEnd;
  }, [onEnd]);

  // Main countdown interval
  useEffect(() => {
    // Clear previous interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    // Don't start interval if already expired
    if (remainingSeconds <= 0) {
      setIsExpired(true);
      if (onEndRef.current && !isExpired) {
        onEndRef.current();
      }
      return;
    }

    // Start countdown interval (every 1 second)
    intervalRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        const next = Math.max(0, prev - 1);
        
        // Check if expired
        if (next === 0) {
          setIsExpired(true);
          clearInterval(intervalRef.current);
          
          // Trigger onEnd callback
          if (onEndRef.current) {
            onEndRef.current();
          }
        }
        
        return next;
      });
    }, 1000);

    // Cleanup
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [remainingSeconds, isExpired]);

  /**
   * Reset countdown ke nilai tertentu
   * Digunakan saat bid baru (reset to 15 seconds)
   * @param {number} seconds - New countdown value
   */
  const reset = useCallback((seconds) => {
    setRemainingSeconds(seconds);
    setIsExpired(false);
    lastSyncRef.current = Date.now();
    console.log(`[useCountdown] Reset to ${seconds}s`);
  }, []);

  /**
   * Sync countdown dengan server (koreksi drift)
   * Dipanggil setiap 5 detik dari server broadcast
   * @param {number} serverSeconds - Server's countdown value
   */
  const sync = useCallback((serverSeconds) => {
    const now = Date.now();
    const timeSinceLastSync = (now - lastSyncRef.current) / 1000;
    
    // Only sync if drift is significant (> 2 seconds)
    const localEstimate = Math.max(0, remainingSeconds - timeSinceLastSync);
    const drift = Math.abs(localEstimate - serverSeconds);
    
    if (drift > 2) {
      console.log(`[useCountdown] Sync drift detected: ${drift.toFixed(1)}s. Syncing to ${serverSeconds}s`);
      setRemainingSeconds(serverSeconds);
      setIsExpired(serverSeconds === 0);
    }
    
    lastSyncRef.current = now;
  }, [remainingSeconds]);

  /**
   * Format seconds to MM:SS
   * @param {number} seconds 
   * @returns {string} Formatted time
   */
  const formatTime = useCallback((seconds) => {
    if (seconds <= 0) return '00:00';
    
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, []);

  /**
   * Get formatted time for current countdown
   */
  const formattedTime = formatTime(remainingSeconds);

  /**
   * Get countdown color based on remaining time
   * - Green: > 30s
   * - Yellow: 10-30s
   * - Red: < 10s
   */
  const getCountdownColor = useCallback(() => {
    if (remainingSeconds > 30) return 'green';
    if (remainingSeconds > 10) return 'yellow';
    return 'red';
  }, [remainingSeconds]);

  /**
   * Check if countdown should pulse (< 10s)
   */
  const shouldPulse = remainingSeconds > 0 && remainingSeconds <= 10;

  return {
    remainingSeconds,
    formattedTime,
    isExpired,
    reset,
    sync,
    formatTime,
    getCountdownColor,
    shouldPulse
  };
};
