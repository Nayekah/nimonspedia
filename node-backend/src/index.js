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
const auctionRoutes = require('./routes/auctionRoutes');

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

// Make io instance available to routes
app.set('io', io);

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

// Auction API Routes (support both /api/node/auctions and /api/auctions to match nginx rewrite)
app.use('/api/node/auctions', auctionRoutes);
app.use('/api/auctions', auctionRoutes);

// Initialize auction scheduler
const auctionScheduler = new AuctionScheduler(io);
app.set('auctionScheduler', auctionScheduler);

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
      let targetUserId = null; // for push notification
      if (socket.user.role === 'BUYER') {
          const storeInfo = await chatService.getStoreInfo(storeId); // Asumsi fungsi ini ada
          targetUserId = storeInfo?.user_id;
      } else if (socket.user.role === 'SELLER') {
          targetUserId = buyerId;
      }
      // send push notification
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

  socket.on('message-delivered', async (data) => {
    const { storeId, buyerId, messageId } = data;
    let senderUserId = null;
    if (socket.user.role === 'BUYER') {
        const storeInfo = await chatService.getStoreInfo(storeId);
        senderUserId = storeInfo?.user_id;
    } else if (socket.user.role === 'SELLER') {
        senderUserId = buyerId;
    }
    if (senderUserId) {
        io.to(`user-${senderUserId}`).emit('message-delivered', {
            storeId,
            buyerId,
            messageId,
            clientMessageId: data.clientMessageId || null
        });
    }
  });

  socket.on('message-read', async (data) => {
    const { storeId, buyerId, messageId } = data;
    const roomId = `${storeId}:${buyerId}`;
    try {
        const readerId = socket.user.user_id; 
        await chatService.markMessagesAsRead(storeId, buyerId, readerId);
    } catch (err) {
        console.error('[WS] Error marking message as read in DB:', err);
    }
    let senderUserId = null;
    if (socket.user.role === 'BUYER') {
        const storeInfo = await chatService.getStoreInfo(storeId);
        senderUserId = storeInfo?.user_id;
    } else if (socket.user.role === 'SELLER') {
        senderUserId = buyerId;
    }
    if (senderUserId) {
        io.to(`user-${senderUserId}`).emit('message-read', {
            storeId,
            buyerId,
            messageId,
            clientMessageId: data.clientMessageId
        });
    }
  });

  socket.on('leave-chat-room', (data) => {
    const { storeId, buyerId } = data;
    const roomId = `${storeId}:${buyerId}`;
    socket.leave(roomId);
  });

  console.log(`[WebSocket] User ${user.name} (${user.role}) authenticated: ${socket.id}`);

  socket.on('request-opponent-status', async (data) => {
        const { storeId, buyerId } = data;
        try {
          let targetUserId = null;
          if (socket.user.role === 'BUYER') {
            const storeInfo = await chatService.getStoreInfo(storeId); 
            targetUserId = storeInfo?.user_id;
          } else if (socket.user.role === 'SELLER') {
            targetUserId = buyerId;
          }
          if (targetUserId) {
            const isOnline = io.sockets.adapter.rooms.get(`user-${targetUserId}`)?.size > 0;
            socket.emit('opponent-status', { storeId, buyerId, isOnline });
          }
        } catch (error) {
            console.error('[WS] Error checking opponent status:', error);
        }
    });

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
