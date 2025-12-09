/**
 * Countdown Manager
 * Mengelola countdown timer untuk semua auction aktif
 * - Auto-check active auctions setiap detik
 * - Auto-end auction saat countdown habis
 * - Broadcast countdown sync ke clients
 */

const { getConnection } = require('../database/connection');
const auctionService = require('./auctionService');

// In-memory state untuk countdown tracking
// Format: { auctionId: { remainingSeconds, lastCheck } }
const countdowns = new Map();

let io = null; // Socket.io instance
let intervalId = null; // Interval ID untuk cleanup

/**
 * Initialize countdown manager dengan Socket.io instance
 * @param {SocketIO.Server} socketIo - Socket.io server instance
 */
const startManager = (socketIo) => {
  io = socketIo;
  
  console.log('[CountdownManager] Starting countdown manager...');

  // Load all active auctions
  loadActiveAuctions();

  // Check and activate scheduled auctions
  checkScheduledAuctions();

  // Setup interval untuk check countdown setiap 1 detik
  intervalId = setInterval(async () => {
    await checkCountdowns();
  }, 1000);

  // Setup interval untuk sync countdown ke clients setiap 5 detik
  setInterval(async () => {
    await syncCountdownToClients();
  }, 5000);

  // Setup interval untuk check scheduled auctions setiap 30 detik
  setInterval(async () => {
    await checkScheduledAuctions();
  }, 30000);

  console.log('[CountdownManager] Countdown manager started');
};

/**
 * Stop countdown manager (untuk graceful shutdown)
 */
const stopManager = () => {
  if (intervalId) {
    clearInterval(intervalId);
    console.log('[CountdownManager] Countdown manager stopped');
  }
};

/**
 * Load all active auctions dari database
 * Initialize countdown state untuk masing-masing
 */
const loadActiveAuctions = async () => {
  try {
    const db = await getConnection();
    const result = await db.query(`
      SELECT auction_id, start_time, end_time, current_price, starting_price
      FROM auctions 
      WHERE status = 'active'
    `);

    console.log(`[CountdownManager] Loading ${result.rows.length} active auctions`);

    for (const auction of result.rows) {
      const now = new Date();
      const endTime = new Date(auction.end_time);
      const remainingSeconds = Math.max(0, Math.floor((endTime - now) / 1000));

      // Add to countdown state
      countdowns.set(auction.auction_id, {
        remainingSeconds,
        lastCheck: Date.now(),
        endTime: endTime.getTime()
      });

      console.log(`[CountdownManager]   - Auction ${auction.auction_id}: ${remainingSeconds}s remaining`);
      
      // Jika sudah expired, langsung end
      if (remainingSeconds === 0) {
        await endAuctionAutomatically(auction.auction_id);
      }
    }

  } catch (error) {
    console.error('[CountdownManager] Error loading active auctions:', error);
  }
};

/**
 * Check semua countdown dan end auction jika waktu habis
 */
const checkCountdowns = async () => {
  const now = Date.now();

  for (const [auctionId, state] of countdowns.entries()) {
    // Decrement remaining seconds
    const elapsedSinceLastCheck = Math.floor((now - state.lastCheck) / 1000);
    
    if (elapsedSinceLastCheck >= 1) {
      state.remainingSeconds = Math.max(0, state.remainingSeconds - elapsedSinceLastCheck);
      state.lastCheck = now;
      
      // Debug logging every 5 seconds
      if (state.remainingSeconds % 5 === 0) {
        console.log(`[CountdownManager] Auction ${auctionId}: ${state.remainingSeconds}s remaining`);
      }

      // Jika countdown habis, end auction
      if (state.remainingSeconds <= 0) {
        await endAuctionAutomatically(auctionId);
      }
    }
  }
};

/**
 * End auction otomatis saat countdown habis
 * @param {number} auctionId 
 */
const endAuctionAutomatically = async (auctionId) => {
  try {
    console.log(`[CountdownManager] Countdown expired for auction ${auctionId}. Ending auction...`);

    // Call auction service to end auction
    const result = await auctionService.endAuction(auctionId);

    // Remove dari countdown state
    countdowns.delete(auctionId);

    // Broadcast auction ended ke all clients di room
    if (io) {
      const auctionNamespace = io.of('/auction');
      const roomName = `auction:${auctionId}`;
      
      auctionNamespace.to(roomName).emit('auction_ended', {
        auction_id: auctionId,
        winner_id: result.winner_id,
        winner_name: result.winner_name,
        final_price: result.final_price,
        ended_by: 'countdown',
        order_created: result.order_created
      });

      console.log(`[CountdownManager] Auction ${auctionId} ended. Winner: ${result.winner_name || 'None'}`);
    }

  } catch (error) {
    console.error(`[CountdownManager] Error ending auction ${auctionId}:`, error);
  }
};

/**
 * Sync countdown ke clients setiap 5 detik (koreksi drift)
 */
const syncCountdownToClients = async () => {
  if (!io) return;

  const auctionNamespace = io.of('/auction');

  for (const [auctionId, state] of countdowns.entries()) {
    const roomName = `auction:${auctionId}`;
    
    // Broadcast countdown update
    auctionNamespace.to(roomName).emit('countdown_sync', {
      auction_id: auctionId,
      remaining_seconds: state.remainingSeconds
    });
  }
};

/**
 * Add auction ke countdown tracking
 * Dipanggil saat auction baru dimulai
 * @param {number} auctionId 
 * @param {Date} endTime - End time of auction
 */
const addAuction = async (auctionId, endTime) => {
  const now = Date.now();
  const end = new Date(endTime).getTime();
  const remainingSeconds = Math.max(0, Math.floor((end - now) / 1000));
  
  countdowns.set(auctionId, {
    remainingSeconds,
    lastCheck: now,
    endTime: end
  });

  console.log(`[CountdownManager] + Added auction ${auctionId} with ${remainingSeconds}s countdown`);
};

/**
 * Remove auction dari countdown tracking
 * Dipanggil saat auction berakhir atau cancelled
 * @param {number} auctionId 
 */
const removeAuction = (auctionId) => {
  countdowns.delete(auctionId);
  console.log(`[CountdownManager] - Removed auction ${auctionId} from countdown tracking`);
};

/**
 * Extend countdown by 15 seconds when a new bid is placed
 * @param {number} auctionId 
 */
const extendAuction = async (auctionId) => {
  const state = countdowns.get(auctionId);
  
  if (state) {
    const now = Date.now();
    // Extend end_time by 15 seconds
    state.endTime = state.endTime + 15000;
    state.lastCheck = now;
    
    // Recalculate remaining seconds
    const remainingSeconds = Math.max(0, Math.floor((state.endTime - now) / 1000));
    state.remainingSeconds = remainingSeconds;

    console.log(`[CountdownManager] Extended auction ${auctionId} by 15s, new countdown: ${remainingSeconds}s`);

    // Update end_time in database
    try {
      const db = await getConnection();
      const newEndTime = new Date(state.endTime);
      await db.query(
        'UPDATE auctions SET end_time = $1 WHERE auction_id = $2',
        [newEndTime, auctionId]
      );
    } catch (error) {
      console.error(`[CountdownManager] Error updating end_time in DB:`, error);
    }

    // Broadcast countdown reset to clients
    if (io) {
      const auctionNamespace = io.of('/auction');
      const roomName = `auction:${auctionId}`;
      
      auctionNamespace.to(roomName).emit('countdown_reset', {
        auction_id: auctionId,
        remaining_seconds: remainingSeconds
      });
    }
  } else {
    // Auction not in tracking, load this specific auction
    console.log(`[CountdownManager] Auction ${auctionId} not in tracking, loading it...`);
    try {
      const db = await getConnection();
      const result = await db.query(`
        SELECT auction_id, start_time, end_time
        FROM auctions 
        WHERE auction_id = $1 AND status = 'active'
      `, [auctionId]);

      if (result.rows.length > 0) {
        const auction = result.rows[0];
        const now = Date.now();
        const endTime = new Date(auction.end_time);
        const remainingSeconds = Math.max(0, Math.floor((endTime - now) / 1000));

        // Add to countdown state with extended time
        const extendedEndTime = now + 15000; // 15 seconds from now
        countdowns.set(auction.auction_id, {
          remainingSeconds: 15,
          lastCheck: now,
          endTime: extendedEndTime
        });

        console.log(`[CountdownManager] Loaded auction ${auctionId}, extended to 15s`);

        // Update database
        await db.query(
          'UPDATE auctions SET end_time = $1 WHERE auction_id = $2',
          [new Date(extendedEndTime), auctionId]
        );

        // Broadcast countdown reset
        if (io) {
          const auctionNamespace = io.of('/auction');
          const roomName = `auction:${auctionId}`;
          
          auctionNamespace.to(roomName).emit('countdown_reset', {
            auction_id: auctionId,
            remaining_seconds: 15
          });
        }
      }
    } catch (error) {
      console.error(`[CountdownManager] Error loading auction ${auctionId}:`, error);
    }
  }
};

/**
 * Get remaining seconds untuk auction tertentu
 * @param {number} auctionId 
 * @returns {number|null}
 */
const getRemaining = (auctionId) => {
  const state = countdowns.get(auctionId);
  return state ? state.remainingSeconds : null;
};

/**
 * Check scheduled auctions dan activate yang sudah waktunya
 */
const checkScheduledAuctions = async () => {
  try {
    const db = await getConnection();
    
    // Get all scheduled auctions yang sudah lewat start_time
    const result = await db.query(`
      SELECT auction_id, product_id, start_time, end_time, starting_price
      FROM auctions 
      WHERE status = 'scheduled' 
        AND start_time <= NOW()
      ORDER BY start_time ASC
    `);

    if (result.rows.length > 0) {
      console.log(`[CountdownManager] Found ${result.rows.length} scheduled auctions ready to activate`);
      
      for (const auction of result.rows) {
        await activateScheduledAuction(auction);
      }
    }
  } catch (error) {
    console.error('[CountdownManager] Error checking scheduled auctions:', error);
  }
};

/**
 * Activate a scheduled auction
 * @param {Object} auction - Auction data from database
 */
const activateScheduledAuction = async (auction) => {
  try {
    const db = await getConnection();
    
    // Update status ke 'active'
    await db.query(
      'UPDATE auctions SET status = $1 WHERE auction_id = $2',
      ['active', auction.auction_id]
    );

    console.log(`[CountdownManager] Activated auction ${auction.auction_id}`);

    // Add to countdown tracking
    const now = new Date();
    const endTime = new Date(auction.end_time);
    const remainingSeconds = Math.max(0, Math.floor((endTime - now) / 1000));

    countdowns.set(auction.auction_id, {
      remainingSeconds,
      lastCheck: Date.now(),
      endTime: endTime.getTime()
    });

    // Broadcast to clients
    if (io) {
      const auctionNamespace = io.of('/auction');
      auctionNamespace.emit('auction_started', {
        auction_id: auction.auction_id,
        product_id: auction.product_id,
        starting_price: auction.starting_price,
        remaining_seconds: remainingSeconds
      });
    }
  } catch (error) {
    console.error(`[CountdownManager] Error activating auction ${auction.auction_id}:`, error);
  }
};

/**
 * Get all active countdowns (untuk debugging)
 * @returns {Object}
 */
const getAllCountdowns = () => {
  const result = {};
  for (const [auctionId, state] of countdowns.entries()) {
    result[auctionId] = state.remainingSeconds;
  }
  return result;
};

module.exports = {
  startManager,
  stopManager,
  addAuction,
  removeAuction,
  extendAuction,
  getRemaining,
  getAllCountdowns
};
