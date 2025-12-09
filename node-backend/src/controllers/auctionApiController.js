const pool = require('../database/connection');

/**
 * Controller API Lelang
 * Endpoint REST untuk mengambil data lelang (hanya GET)
 * Operasi tulis dilakukan lewat WebSocket agar konsisten
 */

/**
 * Mengambil daftar lelang yang aktif, dengan paginasi dan pencarian.
 * Endpoint: GET /api/node/auctions/active
 */
async function getActiveAuctions(req, res) {
  const { status = 'active', page = 1, limit = 12, search = '' } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    // Count total
    const countResult = await pool.query(`
      SELECT COUNT(*) 
      FROM auctions a
      JOIN products p ON a.product_id = p.product_id
      WHERE a.status = $1
      AND p.product_name ILIKE $2
    `, [status, `%${search}%`]);

    const total = parseInt(countResult.rows[0].count);

    // Fetch auctions
    const result = await pool.query(`
      SELECT 
        a.auction_id as id,
        a.product_id,
        a.starting_price,
        a.current_price as "currentBid",
        a.min_increment,
        a.start_time as "startTime",
        a.end_time as "endTime",
        a.status,
        p.product_name as "productName",
        p.main_image_path as "productImage",
        (SELECT COUNT(DISTINCT bidder_id) FROM auction_bids WHERE auction_id = a.auction_id) as "bidderCount"
      FROM auctions a
      JOIN products p ON a.product_id = p.product_id
      WHERE a.status = $1
      AND p.product_name ILIKE $2
      ORDER BY a.start_time DESC
      LIMIT $3 OFFSET $4
    `, [status, `%${search}%`, parseInt(limit), offset]);

    res.json({
      success: true,
      auctions: result.rows,
      total: total,
      totalPages: Math.ceil(total / parseInt(limit)),
      currentPage: parseInt(page)
    });
  } catch (error) {
    console.error('[Auction API] Error fetching active auctions:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch auctions',
      message: error.message 
    });
  }
}

/**
 * Mengambil detail lelang berdasarkan ID.
 * Endpoint: GET /api/node/auctions/:id
 */
async function getAuctionDetail(req, res) {
  const auctionId = parseInt(req.params.id);

  if (!auctionId || isNaN(auctionId)) {
    return res.status(400).json({ error: 'Invalid auction ID' });
  }

  try {
    const result = await pool.query(`
      SELECT 
        a.*,
        p.name as product_name,
        p.description as product_description,
        p.image_url as product_image,
        u.username as seller_username,
        u.shop_name as seller_shop_name,
        winner.username as winner_username
      FROM auctions a
      JOIN products p ON a.product_id = p.product_id
      JOIN users u ON p.user_id = u.user_id
      LEFT JOIN users winner ON a.winner_id = winner.user_id
      WHERE a.auction_id = $1
    `, [auctionId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Auction not found' });
    }

    const auction = result.rows[0];

    // Calculate countdown
    const now = new Date();
    const endTime = new Date(auction.end_time);
    const remainingSeconds = Math.max(0, Math.floor((endTime - now) / 1000));

    res.json({
      success: true,
      auction: {
        ...auction,
        remaining_seconds: remainingSeconds
      }
    });
  } catch (error) {
    console.error('Get auction detail error:', error);
    res.status(500).json({ error: 'Failed to fetch auction detail' });
  }
}

/**
 * Mengambil riwayat penawaran (bid) pada lelang tertentu, dengan paginasi.
 * Endpoint: GET /api/node/auctions/:id/bids
 * Query: page, limit
 */
async function getAuctionBids(req, res) {
  const auctionId = parseInt(req.params.id);
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
  const offset = (page - 1) * limit;

  if (!auctionId || isNaN(auctionId)) {
    return res.status(400).json({ error: 'Invalid auction ID' });
  }

  try {
    // Get total count
    const countResult = await pool.query(
      'SELECT COUNT(*) FROM auction_bids WHERE auction_id = $1',
      [auctionId]
    );
    const totalCount = parseInt(countResult.rows[0].count);

    // Get paginated bids
    const bidsResult = await pool.query(`
      SELECT 
        ab.*,
        u.username as bidder_username
      FROM auction_bids ab
      JOIN users u ON ab.bidder_id = u.user_id
      WHERE ab.auction_id = $1
      ORDER BY ab.bid_time DESC
      LIMIT $2 OFFSET $3
    `, [auctionId, limit, offset]);

    res.json({
      success: true,
      bids: bidsResult.rows,
      pagination: {
        page,
        limit,
        total_count: totalCount,
        total_pages: Math.ceil(totalCount / limit),
        has_more: offset + bidsResult.rows.length < totalCount
      }
    });
  } catch (error) {
    console.error('Get auction bids error:', error);
    res.status(500).json({ error: 'Failed to fetch auction bids' });
  }
}

/**
 * Menghentikan lelang secara manual (hanya penjual, butuh autentikasi).
 * Endpoint: POST /api/node/auctions/:id/stop
 */
async function stopAuction(req, res) {
  const auctionId = parseInt(req.params.id);

  if (!auctionId || isNaN(auctionId)) {
    return res.status(400).json({ error: 'Invalid auction ID' });
  }

  // Check authentication (dari session middleware)
  if (!req.session || !req.session.user_id) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const userId = req.session.user_id;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Check ownership
    const auctionResult = await client.query(`
      SELECT a.*, p.user_id as seller_id
      FROM auctions a
      JOIN products p ON a.product_id = p.product_id
      WHERE a.auction_id = $1
      FOR UPDATE
    `, [auctionId]);

    if (auctionResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Auction not found' });
    }

    const auction = auctionResult.rows[0];

    if (auction.seller_id !== userId) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Only seller can stop auction' });
    }

    if (auction.status !== 'active') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: `Cannot stop auction with status: ${auction.status}` });
    }

    // Update status to cancelled
    await client.query(
      'UPDATE auctions SET status = $1, updated_at = NOW() WHERE auction_id = $2',
      ['cancelled', auctionId]
    );

    // Release balance holds for all bids
    const bidsResult = await client.query(
      'SELECT DISTINCT bidder_id FROM auction_bids WHERE auction_id = $1',
      [auctionId]
    );

    for (const bid of bidsResult.rows) {
      await client.query(
        'UPDATE users SET balance_hold = balance_hold - (SELECT MAX(bid_amount) FROM auction_bids WHERE auction_id = $1 AND bidder_id = $2) WHERE user_id = $2',
        [auctionId, bid.bidder_id]
      );
    }

    await client.query('COMMIT');

    res.json({
      success: true,
      message: 'Auction stopped successfully'
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Stop auction error:', error);
    res.status(500).json({ error: 'Failed to stop auction' });
  } finally {
    client.release();
  }
}

module.exports = {
  getActiveAuctions,
  getAuctionDetail,
  getAuctionBids,
  stopAuction
};
