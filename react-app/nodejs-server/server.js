require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { Pool } = require('pg');

// Import routes and middleware
const adminRoutes = require('./routes/admin');
const featureFlagRoutes = require('./routes/featureFlags');
const pushRoutes = require('./routes/push');
const FeatureFlagMiddleware = require('./middleware/FeatureFlagMiddleware');
const FeatureFlagService = require('./services/FeatureFlagService');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // Configure this properly in production
    methods: ["GET", "POST"]
  }
});

// Database connection pool (shared across app)
const dbPool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

// Make io and db accessible in routes
app.set('io', io);
app.set('db', dbPool);

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// Initialize services with shared db pool
const featureFlagService = new FeatureFlagService(dbPool);
const featureFlagMiddleware = new FeatureFlagMiddleware();

// Store connected clients
const connectedClients = new Map();

// WebSocket connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  connectedClients.set(socket.id, socket);

  // Store user info if provided
  socket.on('authenticate', (data) => {
    socket.user = data.user;
    console.log('User authenticated:', data.user?.userId);
  });

  // Join auction room - check auction feature flag
  socket.on('join-auction', async ({ auctionId }) => {
    const canAccess = await featureFlagMiddleware.checkSocketFeature(socket, 'auction_enabled');
    if (!canAccess) return;

    socket.join(`auction-${auctionId}`);
    console.log(`Client ${socket.id} joined auction ${auctionId}`);
  });

  socket.on('leave-auction', ({ auctionId }) => {
    socket.leave(`auction-${auctionId}`);
    console.log(`Client ${socket.id} left auction ${auctionId}`);
  });

  // Join chat room - check chat feature flag
  socket.on('join-chat', async ({ roomId }) => {
    const canAccess = await featureFlagMiddleware.checkSocketFeature(socket, 'chat_enabled');
    if (!canAccess) return;

    socket.join(`chat-${roomId}`);
    console.log(`Client ${socket.id} joined chat ${roomId}`);
  });

  socket.on('leave-chat', ({ roomId }) => {
    socket.leave(`chat-${roomId}`);
    console.log(`Client ${socket.id} left chat ${roomId}`);
  });

  // Place bid - check auction feature flag
  socket.on('place-bid', async (data) => {
    const canAccess = await featureFlagMiddleware.checkSocketFeature(socket, 'auction_enabled');
    if (!canAccess) return;

    // TODO: Implement bid logic
    console.log('Bid placed:', data);
    io.to(`auction-${data.auctionId}`).emit('new-bid', data);
  });

  // Send chat message - check chat feature flag
  socket.on('send-message', async (data) => {
    const canAccess = await featureFlagMiddleware.checkSocketFeature(socket, 'chat_enabled');
    if (!canAccess) return;

    // TODO: Implement chat message logic
    console.log('Message sent:', data);
    io.to(`chat-${data.roomId}`).emit('new-message', data);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
    connectedClients.delete(socket.id);
  });
});

// Routes
app.use('/api/admin', adminRoutes);
app.use('/api/feature-flags', featureFlagRoutes);
app.use('/api/push', pushRoutes);

// Internal API endpoint for PHP to notify about events
app.post('/api/internal/notify', (req, res) => {
  try {
    const { event, data } = req.body;
    
    if (!event || !data) {
      return res.status(400).json({ error: 'Missing event or data' });
    }

    console.log(`Broadcasting event: ${event}`, data);
    
    // Broadcast to all connected clients
    io.emit(event, data);
    
    res.json({ success: true, message: 'Event broadcasted' });
  } catch (error) {
    console.error('Notify error:', error);
    res.status(500).json({ error: 'Failed to broadcast event' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    connections: connectedClients.size,
    timestamp: new Date().toISOString()
  });
});

server.listen(PORT, () => {
  console.log(`WebSocket server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing server...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
