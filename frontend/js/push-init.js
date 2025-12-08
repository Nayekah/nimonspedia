/**
 * checks if user has enabled push notifications in their preferences
 * and subscribes them accordingly (please work)
 */


document.addEventListener('DOMContentLoaded', async function() {
  // Check if user is logged in using PHP session
  const authResponse = await fetch(`${API_BASE_URL}/auth/check`, {
    credentials: 'include'
  });
  
  if (!authResponse.ok) {
    console.log('[Push Auto-Init] User not logged in, skipping push notification setup');
    return;
  }
  
  const authData = await authResponse.json();
  
  if (!authData.success) {
    console.log('[Push Auto-Init] User not logged in, skipping push notification setup');
    return;
  }

  const userId = authData.data.user.user_id;

  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    console.log('[Push Auto-Init] Push notifications not supported');
    return;
  }

  try {
    const initialized = await PushNotificationManager.init();
    
    if (!initialized) {
      console.log('[Push Auto-Init] Failed to initialize');
      return;
    }

    const response = await fetch(`${NODE_API_BASE_URL}/push/subscription-status?userId=${userId}`, {
      credentials: 'include'
    });

    if (!response.ok) {
      console.log('[Push Auto-Init] Failed to fetch user preferences');
      return;
    }

    const data = await response.json();
    
    if (!data.success) {
      return;
    }

    const { isSubscribed, preferences } = data.data;
    
    // Check if user has any notification enabled
    const hasAnyEnabled = preferences.chat_enabled || 
                         preferences.auction_enabled || 
                         preferences.order_enabled;

    // If user has notifications enabled but not subscribed
    if (hasAnyEnabled && !isSubscribed) {
      // Check if permission was previously granted
      if (Notification.permission === 'granted') {
        console.log('[Push Auto-Init] Auto-subscribing based on user preferences');
        try {
          await PushNotificationManager.subscribe();
          console.log('[Push Auto-Init] Successfully subscribed');
        } catch (error) {
          console.error('[Push Auto-Init] Auto-subscribe failed:', error);
        }
      } else {
        console.log('[Push Auto-Init] User has enabled notifications but permission not granted yet');
      }
    } else if (!hasAnyEnabled && isSubscribed) {
      // User disabled all notifications, unsubscribe
      console.log('[Push Auto-Init] User disabled all notifications, unsubscribing');
      try {
        await PushNotificationManager.unsubscribe();
      } catch (error) {
        console.error('[Push Auto-Init] Unsubscribe failed:', error);
      }
    } else if (isSubscribed) {
      console.log('[Push Auto-Init] Already subscribed with preferences:', preferences);
    } else {
      console.log('[Push Auto-Init] User has not enabled push notifications');
    }
  } catch (error) {
    console.error('[Push Auto-Init] Error:', error);
  }
});
