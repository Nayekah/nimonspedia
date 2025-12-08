const express = require('express');
const router = express.Router();
const { getRooms, getHistory } = require('../controllers/chatController');
const { verifySession } = require('../utils/sessionVerifier');
const chatService = require('../services/chatService');

// Middleware to verify session for all chat routes
router.use(async (req, res, next) => {
    const sessionCookie = req.cookies[process.env.SESSION_COOKIE_NAME || 'NIMONSPEDIA_SESSION'];
    const user = await verifySession(sessionCookie);

    if (!user) {
        return res.status(401).json({
            success: false,
            message: 'Unauthorized. Please login.',
        });
    }

    req.user = user;
    next();
});

// GET /api/node/chat/rooms - Get list of chat rooms for current user
router.get('/rooms', getRooms);

// GET /api/node/chat/rooms/:storeId/:buyerId/history - Get message history (Cursor based)
router.get('/rooms/:storeId/:buyerId/history', getHistory);

// POST /api/node/chat/rooms - Create/Ensure a chat room exists
router.post('/rooms', async (req, res) => {
    try {
        const user = req.user;
        const { storeId } = req.body;
        if (user.role !== 'BUYER') {
            return res.status(403).json({ success: false, message: 'Hanya Buyer yang dapat memulai chat.' });
        }
        if (!storeId) {
            return res.status(400).json({ success: false, message: 'Store ID wajib diisi.' });
        }
        // Memanggil service untuk memastikan room ada
        const success = await chatService.createRoom(parseInt(storeId), user.user_id);
        if (success) {
             // Jika sukses, redirect/informasikan frontend untuk membuka chat room
             return res.status(200).json({ 
                 success: true, 
                 message: 'Chat room ready to use.',
                 data: { storeId: parseInt(storeId), buyerId: user.user_id }
             });
        }
    } catch (error) {
        console.error('Error creating room:', error);
        return res.status(500).json({ success: false, message: 'Gagal membuat chat room.' });
    }
});

module.exports = router;