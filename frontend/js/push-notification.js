/**
 * Handles client-side push notification subscription and management
 */

const PushNotificationManager = {
  isSupported: false,
  isSubscribed: false,
  registration: null,
  vapidPublicKey: null,

  async init() {
    console.log('[Push] Initializing push notification manager...');

    if (!('serviceWorker' in navigator)) {
      console.warn('[Push] Service workers are not supported');
      return false;
    }

    if (!('PushManager' in window)) {
      console.warn('[Push] Push notifications are not supported');
      return false;
    }

    this.isSupported = true;

    try {
      // Register service worker
      this.registration = await navigator.serviceWorker.register('/sw.js');
      console.log('[Push] Service worker registered:', this.registration);

      await navigator.serviceWorker.ready;
      console.log('[Push] Service worker ready');

      await this.fetchVapidPublicKey();

      await this.checkSubscriptionStatus();

      return true;
    } catch (error) {
      console.error('[Push] Initialization error:', error);
      return false;
    }
  },

 
  async fetchVapidPublicKey() {
    try {
      const response = await fetch(`${NODE_API_BASE_URL}/push/vapid-public-key`);
      const data = await response.json();

      if (data.success) {
        this.vapidPublicKey = data.data.publicKey;
        console.log('[Push] VAPID public key fetched');
      }
    } catch (error) {
      console.error('[Push] Error fetching VAPID public key:', error);
      throw error;
    }
  },

 
  async checkSubscriptionStatus() {
    try {
      const subscription = await this.registration.pushManager.getSubscription();
      this.isSubscribed = subscription !== null;
      console.log('[Push] Subscription status:', this.isSubscribed);
      return this.isSubscribed;
    } catch (error) {
      console.error('[Push] Error checking subscription status:', error);
      return false;
    }
  },


  async requestPermission() {
    if (!this.isSupported) {
      throw new Error('Push notifications are not supported');
    }

    if (!('Notification' in window)) {
      throw new Error('This browser does not support notifications');
    }

    const permission = await Notification.requestPermission();
    console.log('[Push] Permission result:', permission);

    return permission === 'granted';
  },

  
  urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/\-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  },

  async subscribe() {
    if (!this.isSupported) {
      throw new Error('Push notifications are not supported');
    }

    try {
      // Get userId from PHP session
      const authResponse = await fetch(`${API_BASE_URL}/auth/check`, {
        credentials: 'include'
      });
      
      if (!authResponse.ok) {
        throw new Error('User not logged in');
      }
      
      const authData = await authResponse.json();
      
      if (!authData.success) {
        throw new Error('User not logged in');
      }
      
      const userId = authData.data.user.user_id;

      // Request permission first
      const permissionGranted = await this.requestPermission();
      if (!permissionGranted) {
        throw new Error('Notification permission denied');
      }

      const applicationServerKey = this.urlBase64ToUint8Array(this.vapidPublicKey);
      const subscription = await this.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey
      });

      console.log('[Push] Push subscription created:', subscription);

      // Send subscription to server with userId
      const response = await fetch(`${NODE_API_BASE_URL}/push/subscribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ userId, subscription })
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message || 'Failed to subscribe on server');
      }

      this.isSubscribed = true;
      console.log('[Push] Successfully subscribed to push notifications');

      return true;
    } catch (error) {
      console.error('[Push] Subscription error:', error);
      throw error;
    }
  },

  
  async unsubscribe() {
    if (!this.isSupported) {
      throw new Error('Push notifications are not supported');
    }

    try {
      const subscription = await this.registration.pushManager.getSubscription();
      
      if (!subscription) {
        console.log('[Push] No active subscription found');
        return true;
      }

      // Get auth key from subscription
      const subscriptionJSON = subscription.toJSON();
      const authKey = subscriptionJSON.keys.auth;

      // Unsubscribe on client
      await subscription.unsubscribe();

      const response = await fetch(`${NODE_API_BASE_URL}/push/unsubscribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ authKey })
      });

      const data = await response.json();

      if (!data.success) {
        console.warn('[Push] Server unsubscribe failed:', data.message);
      }

      this.isSubscribed = false;
      console.log('[Push] Successfully unsubscribed from push notifications');

      return true;
    } catch (error) {
      console.error('[Push] Unsubscribe error:', error);
      throw error;
    }
  },

  /**
   * Send a test notification
   */
  async sendTestNotification(type = 'test') {
    try {
      // Get userId from PHP session
      const authResponse = await fetch(`${API_BASE_URL}/auth/check`, {
        credentials: 'include'
      });
      
      if (!authResponse.ok) {
        throw new Error('User not logged in');
      }
      
      const authData = await authResponse.json();
      
      if (!authData.success) {
        throw new Error('User not logged in');
      }
      
      const userId = authData.data.user.user_id;

      const response = await fetch(`${NODE_API_BASE_URL}/push/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ userId, type })
      });

      const data = await response.json();
      console.log('[Push] Test notification sent:', data);
      return data.success;
    } catch (error) {
      console.error('[Push] Test notification error:', error);
      return false;
    }
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = PushNotificationManager;
}
