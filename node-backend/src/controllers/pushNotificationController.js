const pool = require('../config/database');
const { vapidKeys } = require('../config/webPush');
const PushNotificationService = require('../services/pushNotificationService');

/**
 * Get VAPID public key for client-side subscription
 */
const getVapidPublicKey = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      data: {
        publicKey: vapidKeys.publicKey
      }
    });
  } catch (error) {
    console.error('Get VAPID public key error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat mengambil public key'
    });
  }
};

/**
 * Subscribe user to push notifications
 * Uses auth_key from subscription for identification
 */
const subscribe = async (req, res) => {
  try {
    const { userId, subscription } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID tidak ditemukan'
      });
    }

    if (!subscription || !subscription.endpoint || !subscription.keys) {
      return res.status(400).json({
        success: false,
        message: 'Subscription data tidak valid'
      });
    }

    const { endpoint, keys } = subscription;

    // Use auth_key as unique identifier for this subscription
    // Check if subscription already exists by auth_key (more reliable than endpoint)
    const existingSubscription = await pool.query(
      'SELECT subscription_id FROM push_subscriptions WHERE auth_key = $1',
      [keys.auth]
    );

    if (existingSubscription.rows.length > 0) {
      // Update existing subscription (in case user_id or endpoint changed)
      await pool.query(
        'UPDATE push_subscriptions SET user_id = $1, endpoint = $2, p256dh_key = $3, created_at = NOW() WHERE subscription_id = $4',
        [userId, endpoint, keys.p256dh, existingSubscription.rows[0].subscription_id]
      );
    } else {
      // Create new subscription
      await pool.query(
        'INSERT INTO push_subscriptions (user_id, endpoint, p256dh_key, auth_key, created_at) VALUES ($1, $2, $3, $4, NOW())',
        [userId, endpoint, keys.p256dh, keys.auth]
      );
    }

    // Ensure user has push preferences (create with defaults if not exists)
    await pool.query(
      `INSERT INTO push_preferences (user_id, chat_enabled, auction_enabled, order_enabled, updated_at) 
       VALUES ($1, true, true, true, NOW()) 
       ON CONFLICT (user_id) DO NOTHING`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      message: 'Berhasil subscribe ke push notification'
    });
  } catch (error) {
    console.error('Subscribe push notification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat subscribe'
    });
  }
};

/**
 * Unsubscribe user from push notifications
 */
const unsubscribe = async (req, res) => {
  try {
    const { authKey } = req.body;

    if (!authKey) {
      return res.status(400).json({
        success: false,
        message: 'Auth key wajib diisi'
      });
    }

    await pool.query(
      'DELETE FROM push_subscriptions WHERE auth_key = $1',
      [authKey]
    );

    return res.status(200).json({
      success: true,
      message: 'Berhasil unsubscribe dari push notification'
    });
  } catch (error) {
    console.error('Unsubscribe push notification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat unsubscribe'
    });
  }
};

/**
 * Get user's push subscription status
 */
const getSubscriptionStatus = async (req, res) => {
  try {
    const userId = req.query.userId || req.body.userId;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID tidak ditemukan'
      });
    }

    const result = await pool.query(
      'SELECT subscription_id, endpoint, created_at FROM push_subscriptions WHERE user_id = $1',
      [userId]
    );

    // Get user preferences
    const prefResult = await pool.query(
      'SELECT chat_enabled, auction_enabled, order_enabled FROM push_preferences WHERE user_id = $1',
      [userId]
    );

    const preferences = prefResult.rows.length > 0 ? prefResult.rows[0] : {
      chat_enabled: true,
      auction_enabled: true,
      order_enabled: true
    };

    return res.status(200).json({
      success: true,
      data: {
        isSubscribed: result.rows.length > 0,
        subscriptions: result.rows,
        preferences
      }
    });
  } catch (error) {
    console.error('Get subscription status error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat mengambil status subscription'
    });
  }
};

/**
 * Test send notification (for development/testing)
 */
const testNotification = async (req, res) => {
  try {
    const { userId, type = 'test' } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID tidak ditemukan'
      });
    }

    let result;

    switch (type) {
      case 'chat':
        result = await PushNotificationService.sendChatNotification(userId, {
          senderName: 'Test User',
          senderId: 999,
          message: 'This is a test chat notification!',
          messageId: 1,
          timestamp: new Date().toISOString()
        });
        break;

      case 'auction_outbid':
        result = await PushNotificationService.sendOutbidNotification(userId, {
          productName: 'Test Product',
          productId: 1,
          currentBid: 150000,
          auctionId: 1
        });
        break;

      case 'auction_win':
        result = await PushNotificationService.sendAuctionWinNotification(userId, {
          productName: 'Test Product',
          productId: 1,
          winningBid: 200000,
          auctionId: 1
        });
        break;

      case 'order':
        result = await PushNotificationService.sendOrderNotification(userId, {
          orderId: 'ORD-123',
          status: 'approved',
          userRole: 'buyer'
        });
        break;

      default:
        result = await PushNotificationService.sendToUser(userId, {
          title: 'Test Notification',
          body: 'This is a test push notification from Nimonspedia!',
          url: '/',
          data: { type: 'test' }
        });
    }

    return res.status(200).json({
      success: true,
      message: 'Test notification sent',
      result
    });
  } catch (error) {
    console.error('Test notification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat mengirim test notification'
    });
  }
};

/**
 * Send order notification (internal endpoint for PHP backend)
 */
const sendOrderNotification = async (req, res) => {
  try {
    // Verify internal request
    if (req.headers['x-internal-request'] !== 'true') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden'
      });
    }

    const { userId, orderData } = req.body;

    if (!userId || !orderData) {
      return res.status(400).json({
        success: false,
        message: 'userId dan orderData wajib diisi'
      });
    }

    const result = await PushNotificationService.sendOrderNotification(userId, orderData);

    return res.status(200).json({
      success: true,
      message: 'Order notification sent',
      result
    });
  } catch (error) {
    console.error('Send order notification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat mengirim order notification'
    });
  }
};

/**
 * Send chat notification (internal endpoint for PHP backend)
 */
const sendChatNotificationInternal = async (req, res) => {
  try {
    // Verify internal request
    if (req.headers['x-internal-request'] !== 'true') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden'
      });
    }

    const { userId, chatData } = req.body;

    if (!userId || !chatData) {
      return res.status(400).json({
        success: false,
        message: 'userId dan chatData wajib diisi'
      });
    }

    const result = await PushNotificationService.sendChatNotification(userId, chatData);

    return res.status(200).json({
      success: true,
      message: 'Chat notification sent',
      result
    });
  } catch (error) {
    console.error('Send chat notification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat mengirim chat notification'
    });
  }
};

module.exports = {
  getVapidPublicKey,
  subscribe,
  unsubscribe,
  getSubscriptionStatus,
  testNotification,
  sendOrderNotification,
  sendChatNotificationInternal
};
