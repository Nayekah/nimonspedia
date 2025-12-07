const express = require('express');
const FeatureFlagService = require('../services/FeatureFlagService');

const router = express.Router();

// Get feature flag service instance with db from app
const getFeatureFlagService = (req) => {
  const db = req.app.get('db');
  return new FeatureFlagService(db);
};

/**
 * (placeholder)
 */
const getUserId = (req) => {
  // TODO: Get user ID from session or JWT token
  // For now, check query param for testing
  return req.query.userId || req.user?.userId || null;
};

/**
 * GET /api/feature-flags
 */
router.get('/', async (req, res) => {
  try {
    const userId = getUserId(req);
    const featureFlagService = getFeatureFlagService(req);
    const flags = await featureFlagService.getUserFeatureFlags(userId);
    
    res.json({
      success: true,
      flags
    });
  } catch (error) {
    console.error('Get feature flags error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get feature flags'
    });
  }
});

/**
 * GET /api/feature-flags/:featureName
 */
router.get('/:featureName', async (req, res) => {
  try {
    const { featureName } = req.params;
    const userId = getUserId(req);
    
    const featureFlagService = getFeatureFlagService(req);
    const check = await featureFlagService.isFeatureEnabled(featureName, userId);
    
    res.json({
      success: true,
      feature: featureName,
      ...check
    });
  } catch (error) {
    console.error('Check feature flag error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check feature flag'
    });
  }
});

module.exports = router;
