// Load environment variables
require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const cookieParser = require('cookie-parser');

// Import routes
const adminRoutes = require('./routes/adminRoutes');
const auctionRoutes = require('./routes/auctionRoutes');

// Import WebSocket handlers
const sessionVerifier = require('./middleware/sessionVerifier');
const { registerAuctionHandlers } = require('./controllers/auctionSocketController');

// Import services
const countdownManager = require('./services/countdownManager');

const app = express();
const server = http.createServer(app);

// =============================================
// SOCKET.IO CONFIGURATION
// =============================================
const allowedOrigins = [
  'http://localhost',
  'http://localhost:5173',
  'http://localhost:5174',
  process.env.FRONTEND_URL
].filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true, // Allow cookies to be sent
    methods: ['GET', 'POST']
  },
  // Heartbeat configuration untuk keep-alive
  pingInterval: 25000, // Send ping every 25 seconds
  pingTimeout: 20000,  // Wait 20 seconds for pong response
  transports: ['websocket', 'polling'], // Support both transports
  allowEIO3: true // Support older Socket.io clients
});

// =============================================
// REST API MIDDLEWARE
// =============================================
app.use(cors({ 
  origin: allowedOrigins, 
  credentials: true 
}));
app.use(express.json());
app.use(cookieParser());

// Root endpoint
app.get('/', (req, res) => {
  res.json({ 
    name: 'Nimonspedia Node.js Backend',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: '/health',
      api: '/api',
      admin: '/api/node/admin',
      auctions: '/api/node/auctions'
    },
    websocket: {
      auction: '/auction',
      chat: '/chat'
    }
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    service: 'node-backend', 
    timestamp: new Date().toISOString(),
    websocket: 'enabled'
  });
});

// API Routes
app.get('/api', (req, res) => {
  res.json({ 
    message: 'Nimonspedia Node.js API', 
    version: '1.0.0',
    features: ['WebSocket', 'Auction', 'Chat', 'Push Notifications']
  });
});

// Mount API routes
app.use('/api/node/admin', adminRoutes);
app.use('/api/node/auctions', auctionRoutes);

// =============================================
// WEBSOCKET NAMESPACES
// =============================================

/**
 * Auction Namespace: /auction
 * Handle real-time bidding dan countdown timer
 */
const auctionNamespace = io.of('/auction');

// Track connection attempts to prevent spam
const connectionAttempts = new Map();
const CONNECTION_LIMIT = 5; // Max 5 connections per minute per IP
const CONNECTION_WINDOW = 60000; // 1 minute

// Apply session verification middleware
auctionNamespace.use(sessionVerifier);

// Add rate limiting middleware
auctionNamespace.use((socket, next) => {
  const clientIp = socket.handshake.address;
  const now = Date.now();
  
  if (!connectionAttempts.has(clientIp)) {
    connectionAttempts.set(clientIp, []);
  }
  
  const attempts = connectionAttempts.get(clientIp);
  
  // Remove old attempts outside window
  const recentAttempts = attempts.filter(time => now - time < CONNECTION_WINDOW);
  
  if (recentAttempts.length >= CONNECTION_LIMIT) {
    console.log(`[Auction] Rate limit exceeded for ${clientIp}`);
    return next(new Error('Too many connection attempts. Please wait.'));
  }
  
  recentAttempts.push(now);
  connectionAttempts.set(clientIp, recentAttempts);
  
  next();
});

// Register auction event handlers
auctionNamespace.on('connection', (socket) => {
  console.log(`[Auction Namespace] New connection: ${socket.id}`);
  registerAuctionHandlers(auctionNamespace, socket);
});

/**
 * Chat Namespace: /chat (placeholder untuk Anggota C)
 * Handle real-time messaging
 */
const chatNamespace = io.of('/chat');
chatNamespace.use(sessionVerifier);
chatNamespace.on('connection', (socket) => {
  console.log(`[Chat Namespace] New connection: ${socket.id}`);
  // TODO: Register chat handlers (Anggota C)
  
  socket.on('disconnect', () => {
    console.log(`[Chat Namespace] Client disconnected: ${socket.id}`);
  });
});

// =============================================
// LEGACY WEBSOCKET (Backward compatibility)
// =============================================
io.on('connection', (socket) => {
  console.log(`[WebSocket] Client connected to root: ${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`[WebSocket] Client disconnected from root: ${socket.id}`);
  });
});

// =============================================
// ERROR HANDLING MIDDLEWARE
// =============================================
app.use((err, req, res, next) => {
  console.error('[Error]', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Terjadi kesalahan pada server',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// =============================================
// START SERVER
// =============================================
const PORT = process.env.PORT || 3111;
server.listen(PORT, () => {
  console.log('='.repeat(50));
  console.log('🚀 Nimonspedia Node.js Backend');
  console.log('='.repeat(50));
  console.log(`📡 HTTP Server: http://localhost:${PORT}`);
  console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
  console.log(`   - Auction Namespace: /auction`);
  console.log(`   - Chat Namespace: /chat`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`⏰ Heartbeat: ping=${25}s, timeout=${20}s`);
  console.log('='.repeat(50));
  
  // Start countdown manager untuk auction
  countdownManager.startManager(io);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('[Server] SIGTERM signal received: closing HTTP server');
  countdownManager.stopManager();
  server.close(() => {
    console.log('[Server] HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('[Server] SIGINT signal received: closing HTTP server');
  countdownManager.stopManager();
  server.close(() => {
    console.log('[Server] HTTP server closed');
    process.exit(0);
  });
});
