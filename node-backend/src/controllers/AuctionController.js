const { getConnection } = require('../database/connection');

/**
 * Mengambil daftar lelang yang aktif, dapat menggunakan pencarian dan paginasi.
 */
const getActiveAuctions = async (req, res) => {
  try {
    const { status = 'active', page = 1, limit = 12, search = '' } = req.query;
    
    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    const pool = getConnection();
    
    // Build query
    let query = `
      SELECT 
        a.auction_id,
        a.product_id,
        a.starting_price,
        a.current_price,
        a.min_increment,
        a.quantity,
        a.start_time,
        a.end_time,
        a.status,
        a.winner_id,
        p.product_name,
        p.main_image_path,
        COUNT(DISTINCT ab.bidder_id) as bidder_count
      FROM auctions a
      LEFT JOIN products p ON a.product_id = p.product_id
      LEFT JOIN auction_bids ab ON a.auction_id = ab.auction_id
      WHERE a.status = $1
    `;
    
    const params = [status];
    let paramIndex = 2;
    
    if (search) {
      query += ` AND p.product_name ILIKE $${paramIndex}`;
      params.push(`%${search}%`);
      paramIndex++;
    }
    
    query += `
      GROUP BY a.auction_id, p.product_id
      ORDER BY a.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    
    params.push(parseInt(limit), offset);
    
    // Get total count
    let countQuery = `
      SELECT COUNT(*) as total
      FROM auctions a
      LEFT JOIN products p ON a.product_id = p.product_id
      WHERE a.status = $1
    `;
    
    const countParams = [status];
    if (search) {
      countQuery += ' AND p.product_name ILIKE $2';
      countParams.push(`%${search}%`);
    }
    
    const [auctionsResult, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, countParams)
    ]);
    
    const total = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(total / parseInt(limit));
    
    res.json({
      auctions: auctionsResult.rows,
      total,
      totalPages,
      currentPage: parseInt(page)
    });
    
  } catch (error) {
    console.error('[AuctionController] Error fetching auctions:', error);
    res.status(500).json({ error: 'Failed to fetch auctions' });
  }
};

/**
 * Mengambil detail lelang berdasarkan ID.
 */
const getAuctionDetail = async (req, res) => {
  try {
    const { id } = req.params;
    console.log('[AuctionController] Fetching auction detail for ID:', id);
    
    const pool = getConnection();
    console.log('[AuctionController] Database connection obtained');
    
    // First, try to get auction data only
    const auctionQuery = `
      SELECT 
        auction_id,
        product_id,
        starting_price,
        current_price,
        min_increment,
        quantity,
        start_time,
        end_time,
        status,
        winner_id,
        created_at
      FROM auctions
      WHERE auction_id = $1
    `;
    
    console.log('[AuctionController] Executing query with params:', [id]);
    const auctionResult = await pool.query(auctionQuery, [id]);
    console.log('[AuctionController] Query result rows:', auctionResult.rows.length);
    
    if (auctionResult.rows.length === 0) {
      return res.status(404).json({ error: 'Auction not found' });
    }
    
    const auction = auctionResult.rows[0];
    
    // Try to get product info (might fail if table doesn't exist)
    let productInfo = {
      product_name: 'Product ' + auction.product_id,
      description: 'No description available',
      main_image_path: null,
      additional_images: null,
      seller_id: null,
      seller_name: 'Unknown'
    };
    
    try {
      const productQuery = `
        SELECT 
          product_name,
          description,
          main_image_path,
          additional_images,
          seller_id
        FROM products
        WHERE product_id = $1
      `;
      const productResult = await pool.query(productQuery, [auction.product_id]);
      if (productResult.rows.length > 0) {
        productInfo = { ...productInfo, ...productResult.rows[0] };
      }
    } catch (err) {
      console.log('[AuctionController] Products table not available:', err.message);
    }
    
    // Try to get bid stats
    let bidStats = {
      bidder_count: 0,
      total_bids: 0
    };
    
    try {
      const bidQuery = `
        SELECT 
          COUNT(DISTINCT bidder_id) as bidder_count,
          COUNT(bid_id) as total_bids
        FROM auction_bids
        WHERE auction_id = $1
      `;
      const bidResult = await pool.query(bidQuery, [id]);
      if (bidResult.rows.length > 0) {
        bidStats = bidResult.rows[0];
      }
    } catch (err) {
      console.log('[AuctionController] Could not fetch bid stats:', err.message);
    }
    
    // Combine all data
    const response = {
      ...auction,
      ...productInfo,
      ...bidStats
    };
    
    res.json({ auction: response });
    
  } catch (error) {
    console.error('[AuctionController] Error fetching auction detail:', error);
    res.status(500).json({ 
      error: 'Failed to fetch auction detail',
      details: error.message 
    });
  }
};

/**
 * Mengambil riwayat penawaran (bid) pada lelang tertentu, dengan paginasi.
 */
const getAuctionBids = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 20 } = req.query;
    
    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    const pool = getConnection();
    
    // Simplified query without JOIN to users table
    const query = `
      SELECT 
        bid_id,
        auction_id,
        bidder_id,
        bid_amount,
        bid_time
      FROM auction_bids
      WHERE auction_id = $1
      ORDER BY bid_time DESC
      LIMIT $2 OFFSET $3
    `;
    
    const countQuery = `
      SELECT COUNT(*) as total
      FROM auction_bids
      WHERE auction_id = $1
    `;
    
    const [bidsResult, countResult] = await Promise.all([
      pool.query(query, [id, parseInt(limit), offset]),
      pool.query(countQuery, [id])
    ]);
    
    const total = parseInt(countResult.rows[0]?.total || 0);
    const totalPages = Math.ceil(total / parseInt(limit));
    
    // Add bidder_name as 'Anonymous' for now since we don't have users table
    const bids = bidsResult.rows.map(bid => ({
      ...bid,
      bidder_name: `Bidder ${bid.bidder_id || 'Unknown'}`
    }));
    
    res.json({
      bids,
      total,
      totalPages,
      currentPage: parseInt(page)
    });
    
  } catch (error) {
    console.error('[AuctionController] Error fetching bids:', error.message);
    res.status(500).json({ 
      error: 'Failed to fetch bids',
      details: error.message 
    });
  }
};

/**
 * Menghentikan lelang secara manual (hanya penjual yang bisa melakukan).
 */
const stopAuction = async (req, res) => {
  try {
    const { id } = req.params;
    
    // TODO: Add seller verification from session
    
    const pool = getConnection();
    
    const query = `
      UPDATE auctions
      SET status = 'ended',
          end_time = NOW()
      WHERE auction_id = $1 AND status = 'active'
      RETURNING *
    `;
    
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Auction not found or already ended' });
    }
    
    res.json({ 
      message: 'Auction stopped successfully',
      auction: result.rows[0]
    });
    
  } catch (error) {
    console.error('[AuctionController] Error stopping auction:', error);
    res.status(500).json({ error: 'Failed to stop auction' });
  }
};

module.exports = {
  getActiveAuctions,
  getAuctionDetail,
  getAuctionBids,
  stopAuction
};
