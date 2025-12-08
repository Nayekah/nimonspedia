const express = require('express');
const router = express.Router();
const pushNotificationController = require('../controllers/pushNotificationController');
const { verifyPhpSession } = require('../middleware/authMiddleware');

// Public route - get VAPID public key
router.get('/vapid-public-key', pushNotificationController.getVapidPublicKey);

// Protected routes - require PHP session authentication
router.post('/subscribe', verifyPhpSession, pushNotificationController.subscribe);
router.post('/unsubscribe', verifyPhpSession, pushNotificationController.unsubscribe);
router.get('/subscription-status', verifyPhpSession, pushNotificationController.getSubscriptionStatus);

// Test route (should be removed in production or protected with admin middleware)
router.post('/test', verifyPhpSession, pushNotificationController.testNotification);

// Internal routes (for PHP backend communication)
router.post('/send-order-notification', pushNotificationController.sendOrderNotification);
router.post('/send-chat-notification', pushNotificationController.sendChatNotificationInternal);

module.exports = router;
