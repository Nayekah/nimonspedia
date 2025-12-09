/**
 * Auction Service
 * Logika inti untuk sistem lelang (auction) dan penawaran (bidding).
 * Fitur utama:
 * - Validasi penawaran
 * - Penanganan transaksi untuk bid (locking, commit/rollback)
 * - Manajemen saldo (hold dan release)
 * - Perhitungan countdown untuk setiap auction
 * - Logika pengakhiran auction dan pembuatan order otomatis
 */

const { getConnection } = require('../database/connection');
const orderService = require('./orderService');

// In-memory state untuk last bid time (untuk countdown calculation)
// Format: { auctionId: lastBidTimestamp }
const lastBidTimes = new Map();

/**
 * Get auction by ID dengan join product dan store info
 * @param {number} auctionId 
 * @returns {Object|null} Auction data atau null jika tidak ditemukan
 */
const getAuctionById = async (auctionId) => {
  try {
    const db = await getConnection();
    const result = await db.query(`
      SELECT 
        a.*,
        p.product_id,
        p.product_name,
        p.description as product_description,
        p.main_image_path,
        p.store_id,
        s.store_name,
        s.user_id as seller_id,
        u.name as winner_name
      FROM auctions a
      INNER JOIN products p ON a.product_id = p.product_id
      INNER JOIN stores s ON p.store_id = s.store_id
      LEFT JOIN users u ON a.winner_id = u.user_id
      WHERE a.auction_id = $1
    `, [auctionId]);
    
    return result.rows[0] || null;
  } catch (error) {
    console.error('[AuctionService] Error getting auction by ID:', error);
    throw error;
  }
};

/**
 * Calculate countdown remaining untuk auction
 * Countdown = 15 detik dari bid terakhir, atau waktu start jika belum ada bid
 * @param {Object} auction - Auction data
 * @returns {number} Remaining seconds
 */
const calculateCountdown = async (auction) => {
  try {
    if (auction.status !== 'active') {
      return 0;
    }

    const now = new Date();
    let referenceTime;

    // Cek apakah ada bid di auction ini
    const db = await getConnection();
    const lastBidResult = await db.query(
      'SELECT bid_time FROM auction_bids WHERE auction_id = $1 ORDER BY bid_time DESC LIMIT 1',
      [auction.auction_id]
    );

    if (lastBidResult.rows.length > 0) {
      // Ada bid, countdown dari bid terakhir
      referenceTime = new Date(lastBidResult.rows[0].bid_time);
      lastBidTimes.set(auction.auction_id, referenceTime.getTime());
    } else {
      // Belum ada bid, countdown dari start_time
      referenceTime = new Date(auction.start_time);
    }

    // Countdown = 15 detik dari reference time
    const elapsedSeconds = Math.floor((now - referenceTime) / 1000);
    const remainingSeconds = Math.max(0, 15 - elapsedSeconds);

    return remainingSeconds;
  } catch (error) {
    console.error('[AuctionService] Error calculating countdown:', error);
    return 0;
  }
};

/**
 * Validate bid sebelum processing
 * @param {number} auctionId 
 * @param {number} bidderId 
 * @param {number} bidAmount 
 * @returns {Object} { valid: boolean, error?: string }
 */
const validateBid = async (auctionId, bidderId, bidAmount) => {
  try {
    const db = await getConnection();

    // 1. Get auction data
    const auction = await getAuctionById(auctionId);
    
    if (!auction) {
      return { valid: false, error: 'Auction not found' };
    }

    // 2. Check auction status = 'active'
    if (auction.status !== 'active') {
      return { valid: false, error: 'Auction is not active' };
    }

    // 3. Check bidAmount >= current_price + min_increment
    const minimumBid = auction.current_price + auction.min_increment;
    if (bidAmount < minimumBid) {
      return { 
        valid: false, 
        error: `Bid amount must be at least Rp ${minimumBid.toLocaleString('id-ID')}` 
      };
    }

    // 4. Check buyer balance >= bidAmount
    const userResult = await db.query(
      'SELECT balance FROM users WHERE user_id = $1',
      [bidderId]
    );

    if (userResult.rows.length === 0) {
      return { valid: false, error: 'User not found' };
    }

    const userBalance = userResult.rows[0].balance;
    if (userBalance < bidAmount) {
      return { 
        valid: false, 
        error: `Insufficient balance. You have Rp ${userBalance.toLocaleString('id-ID')}` 
      };
    }

    // 5. Check user is not seller of this product
    if (bidderId === auction.seller_id) {
      return { valid: false, error: 'Seller cannot bid on their own auction' };
    }

    // Semua validasi lolos
    return { valid: true };

  } catch (error) {
    console.error('[AuctionService] Error validating bid:', error);
    return { valid: false, error: 'Validation failed: ' + error.message };
  }
};

/**
 * Place bid dengan transaction handling
 * Flow:
 * 1. BEGIN TRANSACTION
 * 2. Lock auction row (FOR UPDATE) untuk prevent race condition
 * 3. Re-validate current_price (might have changed during race)
 * 4. Get previous highest bidder (jika ada)
 * 5. Insert new bid record
 * 6. Update auction.current_price
 * 7. Deduct balance dari new bidder (hold)
 * 8. Release balance dari previous bidder (jika ada)
 * 9. COMMIT
 * 
 * @param {number} auctionId 
 * @param {number} bidderId 
 * @param {number} bidAmount 
 * @returns {Object} Bid result dengan data lengkap
 */
const placeBid = async (auctionId, bidderId, bidAmount) => {
  const db = await getConnection();
  const client = await db.connect();

  try {
    // BEGIN TRANSACTION
    await client.query('BEGIN');

    // 1. Lock auction row untuk prevent race condition
    const auctionLockResult = await client.query(
      'SELECT * FROM auctions WHERE auction_id = $1 FOR UPDATE',
      [auctionId]
    );

    if (auctionLockResult.rows.length === 0) {
      throw new Error('Auction not found');
    }

    const auction = auctionLockResult.rows[0];

    // 2. Re-validate current_price (might have changed since validation)
    const minimumBid = auction.current_price + auction.min_increment;
    if (bidAmount < minimumBid) {
      throw new Error(`Bid amount must be at least Rp ${minimumBid.toLocaleString('id-ID')}. Someone placed a higher bid.`);
    }

    // 3. Get previous highest bidder
    const prevBidResult = await client.query(
      'SELECT bidder_id, bid_amount FROM auction_bids WHERE auction_id = $1 ORDER BY bid_amount DESC, bid_time DESC LIMIT 1',
      [auctionId]
    );

    const previousBidder = prevBidResult.rows.length > 0 ? prevBidResult.rows[0] : null;

    // 4. Insert new bid record
    const bidInsertResult = await client.query(
      'INSERT INTO auction_bids (auction_id, bidder_id, bid_amount) VALUES ($1, $2, $3) RETURNING bid_id, bid_time',
      [auctionId, bidderId, bidAmount]
    );

    const { bid_id, bid_time } = bidInsertResult.rows[0];

    // 5. Update auction current_price
    await client.query(
      'UPDATE auctions SET current_price = $1 WHERE auction_id = $2',
      [bidAmount, auctionId]
    );

    // 6. Deduct balance dari new bidder (hold balance)
    const updateBalanceResult = await client.query(
      'UPDATE users SET balance = balance - $1 WHERE user_id = $2 RETURNING balance',
      [bidAmount, bidderId]
    );

    if (updateBalanceResult.rows[0].balance < 0) {
      throw new Error('Insufficient balance after deduction');
    }

    // 7. Release balance dari previous bidder (jika ada dan bukan user yang sama)
    if (previousBidder && previousBidder.bidder_id !== bidderId) {
      await client.query(
        'UPDATE users SET balance = balance + $1 WHERE user_id = $2',
        [previousBidder.bid_amount, previousBidder.bidder_id]
      );

      // TODO: Trigger push notification ke previous bidder (outbid)
      console.log(`[AuctionService] Released Rp ${previousBidder.bid_amount} to user ${previousBidder.bidder_id} (outbid)`);
    }

    // 8. Get bidder name untuk response
    const bidderResult = await client.query(
      'SELECT name FROM users WHERE user_id = $1',
      [bidderId]
    );
    const bidderName = bidderResult.rows[0].name;

    // 9. Get total unique bidders count
    const biddersCountResult = await client.query(
      'SELECT COUNT(DISTINCT bidder_id) as count FROM auction_bids WHERE auction_id = $1',
      [auctionId]
    );
    const totalBidders = parseInt(biddersCountResult.rows[0].count);

    // COMMIT TRANSACTION
    await client.query('COMMIT');

    console.log(`[AuctionService] Bid placed: User ${bidderId} bid Rp ${bidAmount} on auction ${auctionId}`);

    // Update last bid time untuk countdown
    lastBidTimes.set(auctionId, new Date(bid_time).getTime());

    return {
      bid_id,
      bidder_id: bidderId,
      bidder_name: bidderName,
      bid_amount: bidAmount,
      bid_time,
      current_price: bidAmount,
      total_bidders: totalBidders
    };

  } catch (error) {
    // ROLLBACK on error
    await client.query('ROLLBACK');
    console.error('[AuctionService] Error placing bid:', error);
    throw error;
  } finally {
    // Release client back to pool
    client.release();
  }
};

/**
 * Handle outbid (dipanggil setelah bid baru sukses)
 * Release balance previous bidder dan kirim notifikasi
 * @param {number} previousBidderId 
 * @param {number} previousBidAmount 
 */
const handleOutbid = async (previousBidderId, previousBidAmount) => {
  try {
    const db = await getConnection();
    
    // Release balance
    await db.query(
      'UPDATE users SET balance = balance + $1 WHERE user_id = $2',
      [previousBidAmount, previousBidderId]
    );

    // TODO: Trigger push notification
    console.log(`[AuctionService] User ${previousBidderId} has been outbid. Balance refunded: Rp ${previousBidAmount}`);

  } catch (error) {
    console.error('[AuctionService] Error handling outbid:', error);
  }
};

/**
 * Verify if user is seller of the auction product
 * @param {number} auctionId 
 * @param {number} userId 
 * @returns {boolean}
 */
const verifySeller = async (auctionId, userId) => {
  try {
    const db = await getConnection();
    const result = await db.query(`
      SELECT s.user_id 
      FROM auctions a
      INNER JOIN products p ON a.product_id = p.product_id
      INNER JOIN stores s ON p.store_id = s.store_id
      WHERE a.auction_id = $1
    `, [auctionId]);

    if (result.rows.length === 0) {
      return false;
    }

    return result.rows[0].user_id === userId;
  } catch (error) {
    console.error('[AuctionService] Error verifying seller:', error);
    return false;
  }
};

/**
 * End auction dan determine winner
 * Flow:
 * 1. Update auction status = 'ended', set end_time
 * 2. Get highest bidder sebagai winner
 * 3. Set winner_id di auction
 * 4. Create order otomatis (via orderService)
 * 5. Send notifications ke winner dan seller
 * 
 * @param {number} auctionId 
 * @returns {Object} Result dengan winner info dan order status
 */
const endAuction = async (auctionId) => {
  const db = await getConnection();
  const client = await db.connect();

  try {
    await client.query('BEGIN');

    // 1. Get auction data
    const auctionResult = await client.query(
      'SELECT * FROM auctions WHERE auction_id = $1 FOR UPDATE',
      [auctionId]
    );

    if (auctionResult.rows.length === 0) {
      throw new Error('Auction not found');
    }

    const auction = auctionResult.rows[0];

    if (auction.status === 'ended' || auction.status === 'cancelled') {
      throw new Error('Auction already ended or cancelled');
    }

    // 2. Get highest bidder (winner)
    const winnerResult = await client.query(
      'SELECT bidder_id, bid_amount FROM auction_bids WHERE auction_id = $1 ORDER BY bid_amount DESC, bid_time ASC LIMIT 1',
      [auctionId]
    );

    let winnerId = null;
    let finalPrice = auction.starting_price;
    let orderCreated = false;

    if (winnerResult.rows.length > 0) {
      winnerId = winnerResult.rows[0].bidder_id;
      finalPrice = winnerResult.rows[0].bid_amount;

      // 3. Update auction dengan winner
      await client.query(
        'UPDATE auctions SET status = $1, end_time = NOW(), winner_id = $2 WHERE auction_id = $3',
        ['ended', winnerId, auctionId]
      );

      // 4. Create order otomatis dengan status 'approved'
      const orderResult = await orderService.createOrderFromAuction(client, auction, winnerId);
      orderCreated = orderResult.success;

      console.log(`[AuctionService] Auction ${auctionId} ended. Winner: User ${winnerId}, Price: Rp ${finalPrice}`);
    } else {
      // No bids, just end auction tanpa winner
      await client.query(
        'UPDATE auctions SET status = $1, end_time = NOW() WHERE auction_id = $2',
        ['ended', auctionId]
      );

      console.log(`[AuctionService] Auction ${auctionId} ended with no bids`);
    }

    await client.query('COMMIT');

    // 5. Get winner name
    let winnerName = null;
    if (winnerId) {
      const userResult = await db.query('SELECT name FROM users WHERE user_id = $1', [winnerId]);
      winnerName = userResult.rows[0]?.name || 'Unknown';
    }

    // Cleanup last bid time
    lastBidTimes.delete(auctionId);

    return {
      auction_id: auctionId,
      winner_id: winnerId,
      winner_name: winnerName,
      final_price: finalPrice,
      order_created: orderCreated
    };

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[AuctionService] Error ending auction:', error);
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Get last bid time untuk auction (untuk countdown manager)
 * @param {number} auctionId 
 * @returns {number|null} Timestamp atau null
 */
const getLastBidTime = (auctionId) => {
  return lastBidTimes.get(auctionId) || null;
};

/**
 * Update last bid time (dipanggil oleh countdown manager)
 * @param {number} auctionId 
 * @param {number} timestamp 
 */
const updateLastBidTime = (auctionId, timestamp) => {
  lastBidTimes.set(auctionId, timestamp);
};

module.exports = {
  getAuctionById,
  calculateCountdown,
  validateBid,
  placeBid,
  handleOutbid,
  verifySeller,
  endAuction,
  getLastBidTime,
  updateLastBidTime
};
