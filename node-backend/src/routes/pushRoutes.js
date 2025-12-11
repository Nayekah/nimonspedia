const express = require('express');
const router = express.Router();
const pushService = require('../services/pushService');
const { verifySession } = require('../utils/sessionVerifier');

// Send order notification 
router.post('/order-notification', async (req, res) => {
  try {
    const { userId, orderId, status } = req.body;

    if (!userId || !orderId || !status) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: userId, orderId, status',
      });
    }

    const result = await pushService.sendOrderNotification(userId, { orderId, status });

    res.json({
      success: true,
      message: 'Order notification sent',
      data: result,
    });
  } catch (error) {
    console.error('[Push API] Error sending order notification:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send order notification',
    });
  }
});

// Send order notification (called by PHP backend)
router.post('/send-order', async (req, res) => {
  try {
    const { userId, orderId, status } = req.body;

    if (!userId || !orderId || !status) {
      return res.status(400).json({
        success: false,
        message: 'userId, orderId, and status are required',
      });
    }

    const result = await pushService.sendOrderNotification(userId, {
      orderId,
      status,
    });

    res.json({
      success: true,
      message: 'Order notification sent',
      data: result,
    });
  } catch (error) {
    console.error('[Internal Push API] Error sending order notification:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send order notification',
    });
  }
});

// Get VAPID public key
router.get('/vapid-public-key', (req, res) => {
  res.json({
    success: true,
    data: {
      publicKey: process.env.VAPID_PUBLIC_KEY,
    },
  });
});

// Middleware to verify session for all routes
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

// Subscribe to push notifications
router.post('/subscribe', async (req, res) => {
  try {
    const { subscription } = req.body;

    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({
        success: false,
        message: 'Invalid subscription object',
      });
    }

    const result = await pushService.subscribe(req.user.user_id, subscription);

    res.json({
      success: true,
      message: 'Successfully subscribed to push notifications',
      data: result,
    });
  } catch (error) {
    console.error('[Push API] Error subscribing:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to subscribe to push notifications',
    });
  }
});

// Unsubscribe from push notifications
router.post('/unsubscribe', async (req, res) => {
  try {
    const { endpoint } = req.body;

    if (!endpoint) {
      return res.status(400).json({
        success: false,
        message: 'Endpoint is required',
      });
    }

    await pushService.unsubscribe(req.user.user_id, endpoint);

    res.json({
      success: true,
      message: 'Successfully unsubscribed from push notifications',
    });
  } catch (error) {
    console.error('[Push API] Error unsubscribing:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to unsubscribe from push notifications',
    });
  }
});

// Get push preferences
router.get('/preferences', async (req, res) => {
  try {
    const preferences = await pushService.getPreferences(req.user.user_id);

    res.json({
      success: true,
      data: preferences,
    });
  } catch (error) {
    console.error('[Push API] Error getting preferences:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get push preferences',
    });
  }
});

// Update push preferences
router.put('/preferences', async (req, res) => {
  try {
    const { chat_enabled, auction_enabled, order_enabled } = req.body;

    if (
      typeof chat_enabled !== 'boolean' ||
      typeof auction_enabled !== 'boolean' ||
      typeof order_enabled !== 'boolean'
    ) {
      return res.status(400).json({
        success: false,
        message: 'All preference fields must be boolean values',
      });
    }

    await pushService.updatePreferences(req.user.user_id, {
      chat_enabled,
      auction_enabled,
      order_enabled,
    });

    res.json({
      success: true,
      message: 'Preferences updated successfully',
    });
  } catch (error) {
    console.error('[Push API] Error updating preferences:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update push preferences',
    });
  }
});

// Test notification (for development only)
if (process.env.NODE_ENV === 'development') {
  router.post('/test', async (req, res) => {
    try {
      const payload = {
        title: 'Test Notification',
        body: 'This is a test push notification from Nimonspedia',
        icon: '/favicon.ico',
        tag: 'test-notification',
        type: 'general',
        data: {
          type: 'general',
          url: '/',
        },
      };

      const result = await pushService.sendToUser(req.user.user_id, payload);

      res.json({
        success: true,
        message: 'Test notification sent',
        data: result,
      });
    } catch (error) {
      console.error('[Push API] Error sending test notification:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to send test notification',
      });
    }
  });
}

module.exports = router;
