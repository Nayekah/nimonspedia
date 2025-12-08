const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const cookieParser = require('cookie-parser');

// Import routes
const adminRoutes = require('./routes/adminRoutes');
const pushNotificationRoutes = require('./routes/pushNotificationRoutes');

// Import services
const PushNotificationService = require('./services/pushNotificationService');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost',
    credentials: true
  }
});

// Middleware
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost', credentials: true }));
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
app.use('/api/push', pushNotificationRoutes);

// WebSocket
const connectedUsers = new Map(); // userId -> socketId mapping

io.on('connection', (socket) => {
  console.log(`[WebSocket] Client connected: ${socket.id}`);

  // User authentication and registration
  socket.on('register', (userId) => {
    connectedUsers.set(userId, socket.id);
    socket.userId = userId;
    console.log(`[WebSocket] User ${userId} registered with socket ${socket.id}`);
  });

  // Chat message handler
  socket.on('chat_message', async (data) => {
    try {
      const { recipientId, senderId, senderName, message, messageId, timestamp } = data;
      
      console.log(`[WebSocket] Chat message from ${senderId} to ${recipientId}`);

      // Send message to recipient via WebSocket if they're online
      const recipientSocketId = connectedUsers.get(recipientId);
      if (recipientSocketId) {
        io.to(recipientSocketId).emit('chat_message', data);
      }

      // Send push notification if recipient is offline or in background
      try {
        await PushNotificationService.sendChatNotification(recipientId, {
          senderName,
          senderId,
          message,
          messageId,
          timestamp
        });
      } catch (error) {
        console.error('[WebSocket] Error sending chat push notification:', error);
      }

      // Acknowledge message sent
      socket.emit('chat_message_sent', { messageId, success: true });
    } catch (error) {
      console.error('[WebSocket] Chat message error:', error);
      socket.emit('chat_message_sent', { messageId: data.messageId, success: false, error: error.message });
    }
  });

  // Auction bid handler
  socket.on('auction_bid', async (data) => {
    try {
      const { auctionId, productId, productName, productImage, bidderId, bidderName, bidAmount, previousBidderId } = data;

      console.log(`[WebSocket] New bid on auction ${auctionId}: ${bidAmount} by ${bidderId}`);

      // Broadcast bid to all users watching this auction
      io.emit('auction_bid_update', {
        auctionId,
        productId,
        currentBid: bidAmount,
        currentBidder: bidderName,
        timestamp: new Date().toISOString()
      });

      // Send outbid notification to previous bidder
      if (previousBidderId && previousBidderId !== bidderId) {
        try {
          await PushNotificationService.sendOutbidNotification(previousBidderId, {
            productName,
            productId,
            productImage,
            currentBid: bidAmount,
            auctionId
          });
        } catch (error) {
          console.error('[WebSocket] Error sending outbid notification:', error);
        }
      }

      socket.emit('auction_bid_success', { auctionId, success: true });
    } catch (error) {
      console.error('[WebSocket] Auction bid error:', error);
      socket.emit('auction_bid_error', { auctionId: data.auctionId, error: error.message });
    }
  });

  // Auction end handler
  socket.on('auction_ended', async (data) => {
    try {
      const { auctionId, productId, productName, productImage, winnerId, winningBid } = data;

      console.log(`[WebSocket] Auction ${auctionId} ended. Winner: ${winnerId}`);

      // Broadcast auction end to all users
      io.emit('auction_ended', {
        auctionId,
        productId,
        winnerId,
        winningBid
      });

      // Send win notification to winner
      if (winnerId) {
        try {
          await PushNotificationService.sendAuctionWinNotification(winnerId, {
            productName,
            productId,
            productImage,
            winningBid,
            auctionId
          });
        } catch (error) {
          console.error('[WebSocket] Error sending auction win notification:', error);
        }
      }
    } catch (error) {
      console.error('[WebSocket] Auction ended handler error:', error);
    }
  });

  // Auction ending soon notification (triggered by server-side timer)
  socket.on('auction_ending_soon', async (data) => {
    try {
      const { auctionId, productId, productName, productImage, currentBid, endsAt, bidderIds } = data;

      console.log(`[WebSocket] Auction ${auctionId} ending soon`);

      // Broadcast to all connected users
      io.emit('auction_ending_soon', {
        auctionId,
        productId,
        productName,
        timeRemaining: data.timeRemaining
      });

      // Send push notifications to all bidders
      if (bidderIds && bidderIds.length > 0) {
        try {
          await PushNotificationService.sendAuctionEndingSoonNotification(bidderIds, {
            productName,
            productId,
            productImage,
            currentBid,
            auctionId,
            endsAt,
            timeRemaining: data.timeRemaining
          });
        } catch (error) {
          console.error('[WebSocket] Error sending ending soon notifications:', error);
        }
      }
    } catch (error) {
      console.error('[WebSocket] Auction ending soon handler error:', error);
    }
  });

  socket.on('disconnect', () => {
    if (socket.userId) {
      connectedUsers.delete(socket.userId);
      console.log(`[WebSocket] User ${socket.userId} disconnected`);
    }
    console.log(`[WebSocket] Client disconnected: ${socket.id}`);
  });
});

// Export io for use in other modules
module.exports.io = io;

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
});
