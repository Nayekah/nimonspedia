const FeatureFlagService = require('../services/FeatureFlagService');

class FeatureFlagMiddleware {
  constructor() {
    this.featureFlagService = new FeatureFlagService();
  }

  checkAuctionEnabled() {
    return async (req, res, next) => {
      try {
        const userId = req.user?.userId || null;
        const check = await this.featureFlagService.isFeatureEnabled('auction_enabled', userId);

        if (!check.enabled) {
          return res.status(403).json({
            success: false,
            error: 'Feature disabled',
            message: check.reason || 'Auction feature is currently disabled',
            scope: check.scope
          });
        }

        next();
      } catch (error) {
        console.error('Auction feature check error:', error);
        next(); 
      }
    };
  }

  checkChatEnabled() {
    return async (req, res, next) => {
      try {
        const userId = req.user?.userId || null;
        const check = await this.featureFlagService.isFeatureEnabled('chat_enabled', userId);

        if (!check.enabled) {
          return res.status(403).json({
            success: false,
            error: 'Feature disabled',
            message: check.reason || 'Chat feature is currently disabled',
            scope: check.scope
          });
        }

        next();
      } catch (error) {
        console.error('Chat feature check error:', error);
        next(); 
      }
    };
  }


  checkCheckoutEnabled() {
    return async (req, res, next) => {
      try {
        const userId = req.user?.userId || null;
        const check = await this.featureFlagService.isFeatureEnabled('checkout_enabled', userId);

        if (!check.enabled) {
          return res.status(403).json({
            success: false,
            error: 'Feature disabled',
            message: check.reason || 'Checkout feature is currently disabled',
            scope: check.scope
          });
        }

        next();
      } catch (error) {
        console.error('Checkout feature check error:', error);
        next(); 
      }
    };
  }

  /**
   * WebSocket 
   */
  async checkSocketFeature(socket, featureName) {
    try {
      const userId = socket.user?.userId || null;
      const check = await this.featureFlagService.isFeatureEnabled(featureName, userId);

      if (!check.enabled) {
        socket.emit('feature-disabled', {
          feature: featureName,
          reason: check.reason || `${featureName} is currently disabled`,
          scope: check.scope
        });
        return false;
      }

      return true;
    } catch (error) {
      console.error('Socket feature check error:', error);
      return true; 
    }
  }
}

module.exports = FeatureFlagMiddleware;
