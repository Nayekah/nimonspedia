// Auction Socket Controller
// Mengelola semua event WebSocket yang berhubungan dengan auction dan bidding secara real-time

const auctionService = require('../services/auctionService');
const countdownManager = require('../services/countdownManager');

// Mendaftarkan semua event handler untuk auction WebSocket
// @param {SocketIO.Namespace} io - Instance namespace dari Socket.io
// @param {SocketIO.Socket} socket - Instance koneksi Socket
const registerAuctionHandlers = (io, socket) => {
  // Handle both authenticated and anonymous users
  const userName = socket.user?.name || 'Anonymous';
  const userRole = socket.user?.role || 'guest';
  console.log(`[Auction] User ${userName} (${userRole}) connected to auction namespace`);

  // Event: join_auction
  // User masuk ke room auction tertentu untuk menerima update secara real-time
  socket.on('join_auction', async (data) => {
    try {
      const { auction_id } = data;

      if (!auction_id) {
        socket.emit('error', { message: 'auction_id is required' });
        return;
      }

      // Verify auction exists dan get data
      const auction = await auctionService.getAuctionById(auction_id);
      
      if (!auction) {
        socket.emit('error', { message: 'Auction not found' });
        return;
      }

      // Join ke room
      const roomName = `auction:${auction_id}`;
      socket.join(roomName);
      
      console.log(`[Auction] ${userName} joined room: ${roomName}`);

      // Get countdown remaining
      const countdown = await auctionService.calculateCountdown(auction);

      // Emit success dengan auction data
      socket.emit('joined_auction', {
        auction_id,
        status: auction.status,
        current_price: auction.current_price,
        countdown_seconds: countdown,
        message: 'Successfully joined auction room'
      });

    } catch (error) {
      console.error('[Auction] Error joining auction:', error);
      socket.emit('error', { message: 'Failed to join auction', details: error.message });
    }
  });

  // Event: leave_auction
  // User keluar dari room auction
  socket.on('leave_auction', (data) => {
    try {
      const { auction_id } = data;

      if (!auction_id) {
        return;
      }

      const roomName = `auction:${auction_id}`;
      socket.leave(roomName);
      
      console.log(`[Auction] ${userName} left room: ${roomName}`);

    } catch (error) {
      console.error('[Auction] Error leaving auction:', error);
    }
  });

  // Event: place_bid
  // User (buyer) melakukan penawaran pada auction
  socket.on('place_bid', async (data) => {
    try {
      const { auction_id, bid_amount } = data;

      // Debug logging
      console.log(`[Auction] place_bid attempt by user:`, socket.user);
      console.log(`[Auction] User object:`, JSON.stringify(socket.user, null, 2));
      console.log(`[Auction] User role:`, socket.user?.role);
      console.log(`[Auction] Role check:`, socket.user?.role !== 'BUYER');

      // Validation
      if (!auction_id || !bid_amount) {
        socket.emit('bid_error', { message: 'auction_id and bid_amount are required' });
        return;
      }

      // Verify user is BUYER
      if (!socket.user || socket.user.role !== 'BUYER') {
        console.log(`[Auction] Bid rejected - user:`, socket.user, `role:`, socket.user?.role);
        socket.emit('bid_error', { message: 'Only buyers can place bids' });
        return;
      }

      // Validate bid
      const validation = await auctionService.validateBid(auction_id, socket.user.userId, bid_amount);
      
      if (!validation.valid) {
        socket.emit('bid_error', { message: validation.error });
        return;
      }

      // Place bid (includes transaction, balance hold, etc.)
      const bidResult = await auctionService.placeBid(auction_id, socket.user.userId, bid_amount);

      // Send success confirmation to bidder
      socket.emit('bid_success', {
        bid_id: bidResult.bid_id,
        auction_id: auction_id,
        bid_amount: bidResult.bid_amount,
        current_price: bidResult.current_price
      });

      // Extend countdown ke 15 detik (setiap bid baru)
      countdownManager.extendAuction(auction_id);

      // Broadcast bid update ke semua user di room
      const roomName = `auction:${auction_id}`;
      io.to(roomName).emit('bid_update', {
        bid_id: bidResult.bid_id,
        bidder_id: bidResult.bidder_id,
        bidder_name: bidResult.bidder_name,
        bid_amount: bidResult.bid_amount,
        bid_time: bidResult.bid_time,
        current_price: bidResult.current_price,
        countdown_reset: true, // Signal to client to reset countdown to 15s
        total_bidders: bidResult.total_bidders
      });

      console.log(`[Auction] ${socket.user.name} placed bid: Rp ${bid_amount} on auction ${auction_id}`);

    } catch (error) {
      console.error('[Auction] Error placing bid:', error);
      socket.emit('bid_error', { 
        message: 'Failed to place bid', 
        details: error.message 
      });
    }
  });

  // Event: stop_auction
  // Seller menghentikan auction sebelum waktu habis
  socket.on('stop_auction', async (data) => {
    try {
      const { auction_id } = data;

      if (!auction_id) {
        socket.emit('error', { message: 'auction_id is required' });
        return;
      }

      // Verify user is seller of the product
      const isSeller = await auctionService.verifySeller(auction_id, user.userId);
      
      if (!isSeller) {
        socket.emit('error', { message: 'Only the seller can stop this auction' });
        return;
      }

      // End auction and determine winner
      const result = await auctionService.endAuction(auction_id);

      // Broadcast auction ended ke semua user di room
      const roomName = `auction:${auction_id}`;
      io.to(roomName).emit('auction_ended', {
        auction_id,
        winner_id: result.winner_id,
        winner_name: result.winner_name,
        final_price: result.final_price,
        ended_by: 'seller',
        order_created: result.order_created
      });

      console.log(`[Auction] Seller ${userName} stopped auction ${auction_id}`);

    } catch (error) {
      console.error('[Auction] Error stopping auction:', error);
      socket.emit('error', { 
        message: 'Failed to stop auction', 
        details: error.message 
      });
    }
  });

  // Event: disconnect
  // Membersihkan resource saat user disconnect
  socket.on('disconnect', () => {
    console.log(`[Auction] User ${userName} disconnected from auction namespace`);
  });
};

module.exports = { registerAuctionHandlers };
