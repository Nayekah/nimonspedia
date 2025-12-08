const pool = require('../config/database');
const { webPush } = require('../config/webPush');

/**
 * Push Notification Service
 * Handles sending encrypted push notifications to users
 */
class PushNotificationService {
  /**
   * Send notification to a specific user
   * @param {number} userId - The user ID to send notification to
   * @param {object} payload - Notification payload
   * @param {string} payload.title - Notification title
   * @param {string} payload.body - Notification body
   * @param {string} payload.icon - Notification icon URL
   * @param {string} payload.url - URL to open when notification is clicked
   * @param {object} payload.data - Additional data
   */
  static async sendToUser(userId, payload) {
    try {
      // Get user's push subscriptions
      const result = await pool.query(
        'SELECT subscription_id, endpoint, p256dh_key, auth_key FROM push_subscriptions WHERE user_id = $1',
        [userId]
      );

      if (result.rows.length === 0) {
        console.log(`No active push subscriptions for user ${userId}`);
        return { success: true, sent: 0 };
      }

      const notificationPayload = JSON.stringify({
        title: payload.title,
        body: payload.body,
        icon: payload.icon || '/images/logo.png',
        badge: '/images/badge.png',
        url: payload.url || '/',
        data: payload.data || {},
        timestamp: Date.now()
      });

      let successCount = 0;
      let failedSubscriptions = [];

      // Send to all user's subscriptions (different devices/browsers)
      for (const subscription of result.rows) {
        try {
          const pushSubscription = {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dh_key,
              auth: subscription.auth_key
            }
          };
          
          await webPush.sendNotification(pushSubscription, notificationPayload);
          successCount++;
        } catch (error) {
          console.error(`Failed to send push notification to subscription ${subscription.subscription_id}:`, error);
          
          // If subscription is invalid, delete it
          if (error.statusCode === 410 || error.statusCode === 404) {
            failedSubscriptions.push(subscription.subscription_id);
          }
        }
      }

      // Delete failed subscriptions
      if (failedSubscriptions.length > 0) {
        await pool.query(
          'DELETE FROM push_subscriptions WHERE subscription_id = ANY($1)',
          [failedSubscriptions]
        );
      }

      return { success: true, sent: successCount, failed: failedSubscriptions.length };
    } catch (error) {
      console.error('Error sending push notification:', error);
      throw error;
    }
  }

  /**
   * Send notification to multiple users
   * @param {array} userIds - Array of user IDs
   * @param {object} payload - Notification payload
   */
  static async sendToUsers(userIds, payload) {
    const results = await Promise.allSettled(
      userIds.map(userId => this.sendToUser(userId, payload))
    );

    return {
      success: true,
      total: userIds.length,
      succeeded: results.filter(r => r.status === 'fulfilled').length,
      failed: results.filter(r => r.status === 'rejected').length
    };
  }

  /**
   * Send chat notification
   * @param {number} recipientId - User receiving the message
   * @param {object} messageData - Message data
   */
  static async sendChatNotification(recipientId, messageData) {
    // Check if user has chat notifications enabled
    const prefResult = await pool.query(
      'SELECT chat_enabled FROM push_preferences WHERE user_id = $1',
      [recipientId]
    );

    // Default to enabled if no preference set
    const chatEnabled = prefResult.rows.length === 0 ? true : prefResult.rows[0].chat_enabled;

    if (!chatEnabled) {
      console.log(`Chat notifications disabled for user ${recipientId}`);
      return { success: true, sent: 0, reason: 'disabled' };
    }

    const payload = {
      title: `New message from ${messageData.senderName}`,
      body: messageData.message.length > 100 
        ? messageData.message.substring(0, 97) + '...' 
        : messageData.message,
      icon: messageData.senderAvatar || '/images/default-avatar.png',
      url: `/chat?userId=${messageData.senderId}`,
      data: {
        type: 'chat',
        senderId: messageData.senderId,
        senderName: messageData.senderName,
        messageId: messageData.messageId,
        timestamp: messageData.timestamp
      }
    };

    return await this.sendToUser(recipientId, payload);
  }

  /**
   * Send auction outbid notification
   * @param {number} userId - User who was outbid
   * @param {object} auctionData - Auction data
   */
  static async sendOutbidNotification(userId, auctionData) {
    // Check if user has auction notifications enabled
    const prefResult = await pool.query(
      'SELECT auction_enabled FROM push_preferences WHERE user_id = $1',
      [userId]
    );

    const auctionEnabled = prefResult.rows.length === 0 ? true : prefResult.rows[0].auction_enabled;

    if (!auctionEnabled) {
      console.log(`Auction notifications disabled for user ${userId}`);
      return { success: true, sent: 0, reason: 'disabled' };
    }

    const payload = {
      title: 'You have been outbid!',
      body: `Someone has outbid you on "${auctionData.productName}". Current bid: Rp ${auctionData.currentBid.toLocaleString('id-ID')}`,
      icon: auctionData.productImage || '/images/auction-icon.png',
      url: `/product-detail.html?id=${auctionData.productId}`,
      data: {
        type: 'auction_outbid',
        productId: auctionData.productId,
        productName: auctionData.productName,
        currentBid: auctionData.currentBid,
        auctionId: auctionData.auctionId
      }
    };

    return await this.sendToUser(userId, payload);
  }

  /**
   * Send auction win notification
   * @param {number} userId - User who won the auction
   * @param {object} auctionData - Auction data
   */
  static async sendAuctionWinNotification(userId, auctionData) {
    // Check if user has auction notifications enabled
    const prefResult = await pool.query(
      'SELECT auction_enabled FROM push_preferences WHERE user_id = $1',
      [userId]
    );

    const auctionEnabled = prefResult.rows.length === 0 ? true : prefResult.rows[0].auction_enabled;

    if (!auctionEnabled) {
      console.log(`Auction notifications disabled for user ${userId}`);
      return { success: true, sent: 0, reason: 'disabled' };
    }

    const payload = {
      title: 'Congratulations! You won the auction!',
      body: `You won "${auctionData.productName}" with bid: Rp ${auctionData.winningBid.toLocaleString('id-ID')}`,
      icon: auctionData.productImage || '/images/auction-win-icon.png',
      url: `/product-detail.html?id=${auctionData.productId}`,
      data: {
        type: 'auction_win',
        productId: auctionData.productId,
        productName: auctionData.productName,
        winningBid: auctionData.winningBid,
        auctionId: auctionData.auctionId
      }
    };

    return await this.sendToUser(userId, payload);
  }

  /**
   * Send auction ending soon notification
   * @param {array} userIds - Users who have bid on the auction
   * @param {object} auctionData - Auction data
   */
  static async sendAuctionEndingSoonNotification(userIds, auctionData) {
    const payload = {
      title: 'Auction ending soon!',
      body: `"${auctionData.productName}" auction ends in ${auctionData.timeRemaining}. Current bid: Rp ${auctionData.currentBid.toLocaleString('id-ID')}`,
      icon: auctionData.productImage || '/images/auction-icon.png',
      url: `/product-detail.html?id=${auctionData.productId}`,
      data: {
        type: 'auction_ending_soon',
        productId: auctionData.productId,
        productName: auctionData.productName,
        currentBid: auctionData.currentBid,
        auctionId: auctionData.auctionId,
        endsAt: auctionData.endsAt
      }
    };

    return await this.sendToUsers(userIds, payload);
  }

  /**
   * Send order status notification
   * @param {number} userId - Buyer or seller ID
   * @param {object} orderData - Order data
   */
  static async sendOrderNotification(userId, orderData) {
    // Check if user has order notifications enabled
    const prefResult = await pool.query(
      'SELECT order_enabled FROM push_preferences WHERE user_id = $1',
      [userId]
    );

    const orderEnabled = prefResult.rows.length === 0 ? true : prefResult.rows[0].order_enabled;

    if (!orderEnabled) {
      console.log(`Order notifications disabled for user ${userId}`);
      return { success: true, sent: 0, reason: 'disabled' };
    }

    const statusMessages = {
      approved: {
        buyer: `Your order #${orderData.orderId} has been approved by the seller!`,
        seller: `You have approved order #${orderData.orderId}`
      },
      rejected: {
        buyer: `Your order #${orderData.orderId} has been rejected by the seller`,
        seller: `You have rejected order #${orderData.orderId}`
      },
      on_delivery: {
        buyer: `Your order #${orderData.orderId} is on delivery!`,
        seller: `Order #${orderData.orderId} is now on delivery`
      },
      received: {
        buyer: `You have received order #${orderData.orderId}. Thank you for shopping!`,
        seller: `Order #${orderData.orderId} has been received by buyer`
      }
    };

    const titles = {
      approved: 'Order Approved',
      rejected: 'Order Rejected',
      on_delivery: 'Order On Delivery',
      received: 'Order Received'
    };

    const message = statusMessages[orderData.status]?.[orderData.userRole] || 
                   `Order #${orderData.orderId} status updated to ${orderData.status}`;

    const payload = {
      title: titles[orderData.status] || 'Order Update',
      body: message,
      icon: '/images/order-icon.png',
      url: orderData.userRole === 'buyer' 
        ? `/order-history.html?orderId=${orderData.orderId}` 
        : `/seller-orders.html?orderId=${orderData.orderId}`,
      data: {
        type: 'order_status',
        orderId: orderData.orderId,
        status: orderData.status,
        userRole: orderData.userRole
      }
    };

    return await this.sendToUser(userId, payload);
  }
}

module.exports = PushNotificationService;
