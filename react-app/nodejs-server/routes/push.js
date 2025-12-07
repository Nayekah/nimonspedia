const express = require('express');
const PushNotificationService = require('../services/PushNotificationService');

const router = express.Router();

// may be changed in new structure
const getPushService = (req) => {
  const db = req.app.get('db');
  return new PushNotificationService(db);
};

/**
 * GET /api/push/vapid-public-key
 */
router.get('/vapid-public-key', (req, res) => {
  res.json({
    success: true,
    publicKey: process.env.VAPID_PUBLIC_KEY
  });
});

/**
 * POST /api/push/subscribe
 */
router.post('/subscribe', async (req, res) => {
  try {
    const { userId, subscription } = req.body;
    
    if (!userId || !subscription) {
      return res.status(400).json({
        success: false,
        error: 'userId and subscription are required'
      });
    }

    const pushService = getPushService(req);
    await pushService.saveSubscription(userId, subscription);

    res.json({
      success: true,
      message: 'Push subscription saved'
    });
  } catch (error) {
    console.error('Subscribe error:', error);
    console.error('Error details:', error.message);
    console.error('Error stack:', error.stack);
    res.status(500).json({
      success: false,
      error: 'Failed to save subscription',
      details: error.message
    });
  }
});

/**
 * POST /api/push/unsubscribe
 */
router.post('/unsubscribe', async (req, res) => {
  try {
    const { endpoint } = req.body;
    
    if (!endpoint) {
      return res.status(400).json({
        success: false,
        error: 'endpoint is required'
      });
    }

    const pushService = getPushService(req);
    await pushService.removeSubscription(endpoint);

    res.json({
      success: true,
      message: 'Unsubscribed successfully'
    });
  } catch (error) {
    console.error('Unsubscribe error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to unsubscribe'
    });
  }
});

/**
 * Test push notification (for development)
 * POST /api/push/test
 * Body: { userId, type, payload }
 */
router.post('/test', async (req, res) => {
  try {
    const { userId, type, payload } = req.body;
    
    const pushService = getPushService(req);
    const result = await pushService.sendToUser(userId, type, payload);

    res.json({
      success: true,
      result
    });
  } catch (error) {
    console.error('Test push error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
