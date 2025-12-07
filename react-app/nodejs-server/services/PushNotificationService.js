const webpush = require('web-push');

class PushNotificationService {
  constructor(dbPool) {
    this.db = dbPool;
    
    const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
    const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
    const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:admin@nimonspedia.com';
    
    if (vapidPublicKey && vapidPrivateKey) {
      webpush.setVapidDetails(
        vapidSubject,
        vapidPublicKey,
        vapidPrivateKey
      );
    }
  }

  
  async saveSubscription(userId, subscription) {
    try {
      const { endpoint, keys } = subscription;
      
      await this.db.query(
        `INSERT INTO push_subscriptions (user_id, endpoint, p256dh_key, auth_key)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, endpoint) DO UPDATE 
         SET p256dh_key = $3, auth_key = $4`,
        [userId, endpoint, keys.p256dh, keys.auth]
      );
      
      return { success: true };
    } catch (error) {
      console.error('Error saving push subscription:', error);
      throw error;
    }
  }

 
  async getUserSubscriptions(userId) {
    try {
      const result = await this.db.query(
        'SELECT * FROM push_subscriptions WHERE user_id = $1',
        [userId]
      );
      
      return result.rows.map(row => ({
        endpoint: row.endpoint,
        keys: {
          p256dh: row.p256dh_key,
          auth: row.auth_key
        }
      }));
    } catch (error) {
      console.error('Error getting user subscriptions:', error);
      throw error;
    }
  }

  async getUserPreferences(userId) {
    try {
      const result = await this.db.query(
        'SELECT * FROM push_preferences WHERE user_id = $1',
        [userId]
      );
      
      if (result.rows.length === 0) {
        // Return defaults if not set
        return {
          chat_enabled: true,
          auction_enabled: true,
          order_enabled: true
        };
      }
      
      return result.rows[0];
    } catch (error) {
      console.error('Error getting user preferences:', error);
      throw error;
    }
  }

  async sendToUser(userId, notificationType, payload) {
    try {
      const preferences = await this.getUserPreferences(userId);
      const typeKey = `${notificationType}_enabled`;
      
      if (!preferences[typeKey]) {
        console.log(`User ${userId} has ${notificationType} notifications disabled`);
        return { success: false, reason: 'disabled_by_user' };
      }

      const subscriptions = await this.getUserSubscriptions(userId);
      
      if (subscriptions.length === 0) {
        console.log(`User ${userId} has no push subscriptions`);
        return { success: false, reason: 'no_subscriptions' };
      }

      // Send to user
      const results = await Promise.allSettled(
        subscriptions.map(sub => 
          webpush.sendNotification(sub, JSON.stringify(payload))
            .catch(err => {
              if (err.statusCode === 410 || err.statusCode === 404) {
                this.removeSubscription(sub.endpoint);
              }
              throw err;
            })
        )
      );

      const successCount = results.filter(r => r.status === 'fulfilled').length;
      
      return { 
        success: successCount > 0, 
        sent: successCount, 
        total: subscriptions.length 
      };
    } catch (error) {
      console.error('Error sending push notification:', error);
      throw error;
    }
  }

  async removeSubscription(endpoint) {
    try {
      await this.db.query(
        'DELETE FROM push_subscriptions WHERE endpoint = $1',
        [endpoint]
      );
    } catch (error) {
      console.error('Error removing subscription:', error);
    }
  }

 
  async sendChatNotification(recipientUserId, senderName, message, chatId) {
    const payload = {
      title: `New message from ${senderName}`,
      body: message.substring(0, 100), 
      icon: '/public/images/logo.png',
      badge: '/public/images/badge.png',
      tag: `chat-${chatId}`,
      data: {
        type: 'chat',
        chatId,
        url: `/chat/${chatId}`
      }
    };

    return this.sendToUser(recipientUserId, 'chat', payload);
  }


  async sendOutbidNotification(userId, auctionId, auctionTitle, newBidAmount) {
    const payload = {
      title: 'You\'ve been outbid!',
      body: `Someone placed a higher bid on "${auctionTitle}". New bid: Rp ${newBidAmount.toLocaleString()}`,
      icon: '/public/images/logo.png',
      badge: '/public/images/badge.png',
      tag: `auction-outbid-${auctionId}`,
      data: {
        type: 'auction',
        subtype: 'outbid',
        auctionId,
        url: `/auction/${auctionId}`
      }
    };

    return this.sendToUser(userId, 'auction', payload);
  }

  
  async sendAuctionWinNotification(userId, auctionId, auctionTitle, winningBid) {
    const payload = {
      title: 'Congratulations! You won the auction!',
      body: `You won "${auctionTitle}" with bid: Rp ${winningBid.toLocaleString()}`,
      icon: '/public/images/logo.png',
      badge: '/public/images/badge.png',
      tag: `auction-win-${auctionId}`,
      data: {
        type: 'auction',
        subtype: 'win',
        auctionId,
        url: `/auction/${auctionId}`
      }
    };

    return this.sendToUser(userId, 'auction', payload);
  }

 
  async sendAuctionEndingSoonNotification(userId, auctionId, auctionTitle, minutesLeft) {
    const payload = {
      title: 'Auction ending soon!',
      body: `"${auctionTitle}" will end in ${minutesLeft} minutes`,
      icon: '/public/images/logo.png',
      badge: '/public/images/badge.png',
      tag: `auction-ending-${auctionId}`,
      data: {
        type: 'auction',
        subtype: 'ending_soon',
        auctionId,
        url: `/auction/${auctionId}`
      }
    };

    return this.sendToUser(userId, 'auction', payload);
  }

  async sendOrderNotification(userId, orderId, status, orderDetails) {
    const statusMessages = {
      approved: 'Your order has been approved by the seller',
      rejected: 'Your order has been rejected by the seller',
      on_delivery: 'Your order is on the way!',
      received: 'Order delivered successfully'
    };

    const payload = {
      title: `Order #${orderId} ${status}`,
      body: statusMessages[status] || `Order status updated to ${status}`,
      icon: '/public/images/logo.png',
      badge: '/public/images/badge.png',
      tag: `order-${orderId}`,
      data: {
        type: 'order',
        orderId,
        status,
        url: `/order-history`
      }
    };

    return this.sendToUser(userId, 'order', payload);
  }
}

module.exports = PushNotificationService;
