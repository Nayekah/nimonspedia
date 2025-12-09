const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const cookieParser = require('cookie-parser');

// Import routes
const adminRoutes = require('./routes/adminRoutes');
const pushRoutes = require('./routes/pushRoutes');
const internalPushRoutes = require('./routes/internalPushRoutes');
const chatRoutes = require('./routes/chatRoutes');

// Import services
const auctionService = require('./services/auctionService');
const AuctionScheduler = require('./services/auctionScheduler');
const pushService = require('./services/pushService');
const chatService = require('./services/chatService');
const { verifySession, extractSessionCookie } = require('./utils/sessionVerifier');

const allowedOrigins = Array.from(
  new Set(
    [
      process.env.FRONTEND_URL || 'http://localhost',
      'http://localhost',
      'http://127.0.0.1',
      process.env.FRONTEND_DEV_URL,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ].filter(Boolean)
  )
);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
};

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  path: '/ws',
  cors: corsOptions,
});

// Middleware
app.use(cors(corsOptions));
app.use(express.json());
app.use(cookieParser());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'node-backend', timestamp: new Date().toISOString() });
});

// API Routes
app.get('/api', (req, res) => {
  res.json({ message: 'Nimonspedia Node.js API', version: '1.0.0' });
});

// Admin routes
app.use('/api/admin', adminRoutes);

// Push notification routes
app.use('/api/node/push', pushRoutes);

app.use('/api/push', internalPushRoutes);

// Chat API Routes (support both /api/node/chat and /api/chat to match nginx rewrite)
app.use('/api/node/chat', chatRoutes);
app.use('/api/chat', chatRoutes);

// Auction API Routes
app.post('/api/auctions/:auctionId/bids', async (req, res) => {
  try {
    const { auctionId } = req.params;
    const { bidAmount } = req.body;

    // Verify session from cookie
    const sessionCookie = req.cookies[process.env.SESSION_COOKIE_NAME || 'NIMONSPEDIA_SESSION'];
    const user = await verifySession(sessionCookie);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized. Please login.'
      });
    }

    if (user.role !== 'BUYER') {
      return res.status(403).json({
        success: false,
        message: 'Only buyers can place bids'
      });
    }

    // Validate bid amount
    if (!bidAmount || bidAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid bid amount'
      });
    }

    // Place bid
    const result = await auctionService.placeBid(
      parseInt(auctionId),
      user.user_id,
      parseInt(bidAmount)
    );

    // Reset auction timer (15 seconds from now)
    auctionScheduler.resetAuctionTimer(parseInt(auctionId));

    // Get auction details
    const auction = await auctionService.getAuctionById(parseInt(auctionId));
    const bidCount = await auctionService.getBidCount(parseInt(auctionId));

    // Get remaining time
    const remainingSeconds = auctionScheduler.getRemainingTime(parseInt(auctionId));

    // Broadcast new bid to all clients
    io.emit('new-bid', {
      auctionId: parseInt(auctionId),
      bidId: result.bid.bid_id,
      bidderId: user.user_id,
      bidderName: user.name,
      bidAmount: parseInt(bidAmount),
      bidTime: result.bid.bid_time,
      currentPrice: parseInt(bidAmount),
      bidCount: bidCount,
      remainingSeconds: remainingSeconds,
    });

    // Notify previous bidder they were outbid
    if (result.previousBidder) {
      const outbidData = {
        auctionId: parseInt(auctionId),
        productName: auction.product_name,
        previousBid: result.previousBidder.bid_amount,
        newBid: parseInt(bidAmount),
        bidderName: user.name,
      };

      // WebSocket notification
      io.to(`user-${result.previousBidder.bidder_id}`).emit('outbid', outbidData);

      // Push notification
      pushService.sendAuctionNotification(
        result.previousBidder.bidder_id,
        'outbid',
        outbidData
      ).catch(err => console.error('[Bid] Error sending push notification:', err));
    }

    res.json({
      success: true,
      message: 'Bid placed successfully',
      data: {
        bid: result.bid,
        currentPrice: parseInt(bidAmount),
        remainingSeconds: remainingSeconds,
      }
    });
  } catch (error) {
    console.error('[API] Error placing bid:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to place bid'
    });
  }
});

// Get auction details
app.get('/api/auctions/:auctionId', async (req, res) => {
  try {
    const { auctionId } = req.params;
    const auction = await auctionService.getAuctionById(parseInt(auctionId));

    if (!auction) {
      return res.status(404).json({
        success: false,
        message: 'Auction not found'
      });
    }

    const bidCount = await auctionService.getBidCount(parseInt(auctionId));
    const remainingSeconds = auctionScheduler.getRemainingTime(parseInt(auctionId));

    res.json({
      success: true,
      data: {
        ...auction,
        bidCount,
        remainingSeconds,
      }
    });
  } catch (error) {
    console.error('[API] Error getting auction:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get auction details'
    });
  }
});

// Get auction bid history
app.get('/api/auctions/:auctionId/bids', async (req, res) => {
  try {
    const { auctionId } = req.params;
    const { limit = 10, offset = 0 } = req.query;

    const bids = await auctionService.getLatestBids(
      parseInt(auctionId),
      parseInt(limit),
      parseInt(offset)
    );

    res.json({
      success: true,
      data: bids
    });
  } catch (error) {
    console.error('[API] Error getting bids:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get bid history'
    });
  }
});

// Cancel auction (seller only, no bids)
app.post('/api/auctions/:auctionId/cancel', async (req, res) => {
  try {
    const { auctionId } = req.params;

    // Verify session
    const sessionCookie = req.cookies[process.env.SESSION_COOKIE_NAME || 'NIMONSPEDIA_SESSION'];
    const user = await verifySession(sessionCookie);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized. Please login.'
      });
    }

    if (user.role !== 'SELLER') {
      return res.status(403).json({
        success: false,
        message: 'Only sellers can cancel auctions'
      });
    }

    await auctionService.cancelAuction(parseInt(auctionId), user.user_id);

    // Clear auction timer
    auctionScheduler.clearAuctionTimer(parseInt(auctionId));

    // Get auction details
    const auction = await auctionService.getAuctionById(parseInt(auctionId));

    // Broadcast cancellation
    io.emit('auction-cancelled', {
      auctionId: parseInt(auctionId),
      productId: auction.product_id,
      productName: auction.product_name,
    });

    res.json({
      success: true,
      message: 'Auction cancelled successfully'
    });
  } catch (error) {
    console.error('[API] Error cancelling auction:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to cancel auction'
    });
  }
});

// Stop auction early (seller only)
app.post('/api/auctions/:auctionId/stop', async (req, res) => {
  try {
    const { auctionId } = req.params;

    // Verify session
    const sessionCookie = req.cookies[process.env.SESSION_COOKIE_NAME || 'NIMONSPEDIA_SESSION'];
    const user = await verifySession(sessionCookie);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized. Please login.'
      });
    }

    if (user.role !== 'SELLER') {
      return res.status(403).json({
        success: false,
        message: 'Only sellers can stop auctions'
      });
    }

    const result = await auctionService.stopAuction(parseInt(auctionId), user.user_id);

    // Clear auction timer
    auctionScheduler.clearAuctionTimer(parseInt(auctionId));

    // Get auction details
    const auction = await auctionService.getAuctionById(parseInt(auctionId));

    // Broadcast auction ended
    io.emit('auction-ended', {
      auctionId: parseInt(auctionId),
      productId: auction.product_id,
      productName: auction.product_name,
      storeName: auction.store_name,
      hasWinner: result.hasWinner,
      winnerId: result.winnerId || null,
      winningBid: result.winningBid || null,
      orderId: result.orderId || null,
      endTime: auction.end_time,
    });

    res.json({
      success: true,
      message: 'Auction stopped successfully',
      data: result
    });
  } catch (error) {
    console.error('[API] Error stopping auction:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to stop auction'
    });
  }
});

// Initialize auction scheduler
const auctionScheduler = new AuctionScheduler(io);

// WebSocket connection handling
io.on('connection', async (socket) => {
  console.log(`[WebSocket] Client connected: ${socket.id}`);
  console.log(`[WebSocket] Headers:`, socket.handshake.headers.cookie);

  // Verify session
  const sessionCookie = extractSessionCookie(socket);
  console.log(`[WebSocket] Extracted session cookie:`, sessionCookie);

  const user = await verifySession(sessionCookie);

  if (!user) {
    console.log(`[WebSocket] Unauthorized connection: ${socket.id} - No valid session found`);
    socket.emit('error', { message: 'Unauthorized. Please login.' });
    socket.disconnect(true);
    return;
  }

  // Store user data in socket
  socket.user = user;

  // Join user-specific room for notifications
  socket.join(`user-${user.user_id}`);

  socket.on('join-chat-room', async (data) => {
    const { storeId, buyerId } = data;
    const roomId = `${storeId}:${buyerId}`;
    socket.join(roomId);
    try {
      const readerId = socket.user.user_id;
      const readCount = await chatService.markMessagesAsRead(storeId, buyerId, readerId);
      if (readCount > 0) {
        io.to(roomId).emit('messages-read', { storeId, buyerId, readerId });
      }
    } catch (error) {
      console.error('[WebSocket] Error marking messages as read:', error);
    }
  });

  socket.on('send-message', async (data) => {
    const { storeId, buyerId, messageType, content, productId, clientMessageId } = data;
    const roomId = `${storeId}:${buyerId}`;
    if (!storeId || !buyerId || !content || !['text', 'image', 'item_preview'].includes(messageType)) {
      socket.emit('error', { message: 'Invalid message data' });
      return;
    }
    try {
      const newMessage = await chatService.createMessage(
        storeId, buyerId, socket.user.user_id, messageType, content, productId
      );
      const messageData = {
        ...newMessage,
        senderName: socket.user.name,
        storeId,
        buyerId,
        clientMessageId: clientMessageId || null,
      };
      io.to(roomId).emit('new-message', messageData);
      const receiverId = socket.user.role === 'BUYER' ? storeId : buyerId; 
      let targetUserId = null;
      if (socket.user.role === 'BUYER') {
          const storeInfo = await chatService.getStoreInfo(storeId); // Asumsi fungsi ini ada
          targetUserId = storeInfo?.user_id;

      } else if (socket.user.role === 'SELLER') {
          targetUserId = buyerId;
      }
      if (targetUserId) {
          pushService.sendChatNotification(
              targetUserId,
              {
                  senderName: socket.user.name,
                  message: content, 
                  storeId: storeId,
                  buyerId: buyerId
              }
          ).catch(err => console.error('[Chat] Error sending chat notification:', err));
      }
    } catch (error) {
      console.error('[WebSocket] Error sending message:', error);
      socket.emit('error', { message: error.message || 'Failed to send message' });
    }
  });

  socket.on('typing', (data) => {
    const { storeId, buyerId, isTyping } = data;
    const roomId = `${storeId}:${buyerId}`;
    socket.to(roomId).emit('typing-status', {
      senderId: socket.user.user_id,
      senderName: socket.user.name,
      isTyping: isTyping,
      storeId,
      buyerId,
    });
  });

  socket.on('leave-chat-room', (data) => {
    const { storeId, buyerId } = data;
    const roomId = `${storeId}:${buyerId}`;
    socket.leave(roomId);
  });

  console.log(`[WebSocket] User ${user.name} (${user.role}) authenticated: ${socket.id}`);

  // Handle join auction room
  socket.on('join-auction', async (data) => {
    const { auctionId } = data;
    socket.join(`auction-${auctionId}`);
    console.log(`[WebSocket] User ${user.name} joined auction ${auctionId}`);

    // Send current auction state
    try {
      const auction = await auctionService.getAuctionById(auctionId);
      const bidCount = await auctionService.getBidCount(auctionId);
      const remainingSeconds = auctionScheduler.getRemainingTime(auctionId);

      socket.emit('auction-state', {
        auction,
        bidCount,
        remainingSeconds,
      });
    } catch (error) {
      console.error('[WebSocket] Error getting auction state:', error);
    }
  });

  // Handle leave auction room
  socket.on('leave-auction', (data) => {
    const { auctionId } = data;
    socket.leave(`auction-${auctionId}`);
    console.log(`[WebSocket] User ${user.name} left auction ${auctionId}`);
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log(`[WebSocket] User ${user.name} disconnected: ${socket.id}`);
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    message: 'Terjadi kesalahan pada server'
  });
});

// Start server
const PORT = process.env.PORT || 3111;
server.listen(PORT, () => {
  console.log(`Node.js backend running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);

  // Start auction scheduler
  auctionScheduler.start();
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  auctionScheduler.stop();
  server.close(() => {
    console.log('HTTP server closed');
  });
});
