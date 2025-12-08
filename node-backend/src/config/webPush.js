const webPush = require('web-push');

// VAPID keys for Web Push from environment variables
const vapidKeys = {
  publicKey: process.env.VAPID_PUBLIC_KEY,
  privateKey: process.env.VAPID_PRIVATE_KEY
};

if (!vapidKeys.publicKey || !vapidKeys.privateKey) {
  console.error('ERROR: VAPID keys are not configured in environment variables!');
  console.error('Please set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in .env file');
  throw new Error('Missing VAPID keys configuration');
}

// Set VAPID details
webPush.setVapidDetails(
  process.env.VAPID_SUBJECT || 'mailto:admin@nimonspedia.com',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

module.exports = {
  webPush,
  vapidKeys
};
