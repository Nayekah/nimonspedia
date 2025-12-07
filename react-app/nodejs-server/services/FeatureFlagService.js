class FeatureFlagService {
  constructor(dbPool) {
    this.pool = dbPool;
  }

 
  async isFeatureEnabled(featureName, userId = null) {
    try {
      // check global flags (user_id IS NULL)
      const globalQuery = `
        SELECT is_enabled, reason 
        FROM user_feature_access 
        WHERE feature_name = $1 AND user_id IS NULL
        ORDER BY updated_at DESC
        LIMIT 1
      `;
      const globalResult = await this.pool.query(globalQuery, [featureName]);

      if (globalResult.rows.length > 0 && !globalResult.rows[0].is_enabled) {
        return {
          enabled: false,
          reason: globalResult.rows[0].reason || 'Feature is globally disabled',
          scope: 'global'
        };
      }

      // user-specific flags
      if (userId) {
        const userQuery = `
          SELECT is_enabled, reason 
          FROM user_feature_access 
          WHERE feature_name = $1 AND user_id = $2
          ORDER BY updated_at DESC
          LIMIT 1
        `;
        const userResult = await this.pool.query(userQuery, [featureName, userId]);

        if (userResult.rows.length > 0 && !userResult.rows[0].is_enabled) {
          return {
            enabled: false,
            reason: userResult.rows[0].reason || 'Feature is disabled for this user',
            scope: 'user'
          };
        }
      }

      return {
        enabled: true,
        reason: null,
        scope: null
      };
    } catch (error) {
      console.error('Error checking feature flag:', error);
      return {
        enabled: true,
        reason: null,
        scope: null,
        error: error.message
      };
    }
  }

  async getUserFeatureFlags(userId) {
    try {
      const features = ['auction_enabled', 'chat_enabled', 'checkout_enabled'];
      const flags = {};

      for (const feature of features) {
        flags[feature] = await this.isFeatureEnabled(feature, userId);
      }

      return flags;
    } catch (error) {
      console.error('Error getting user feature flags:', error);
      throw error;
    }
  }

  async setGlobalFlag(featureName, isEnabled, reason = null) {
    try {
      const query = `
        INSERT INTO user_feature_access (user_id, feature_name, is_enabled, reason)
        VALUES (NULL, $1, $2, $3)
        ON CONFLICT (user_id, feature_name) 
        WHERE user_id IS NULL
        DO UPDATE SET 
          is_enabled = $2,
          reason = $3,
          updated_at = CURRENT_TIMESTAMP
      `;
      
      await this.pool.query(query, [featureName, isEnabled, reason]);
      return { success: true };
    } catch (error) {
      console.error('Error setting global flag:', error);
      throw error;
    }
  }

  async setUserFlag(userId, featureName, isEnabled, reason = null) {
    try {
      const query = `
        INSERT INTO user_feature_access (user_id, feature_name, is_enabled, reason)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (user_id, feature_name)
        DO UPDATE SET 
          is_enabled = $3,
          reason = $4,
          updated_at = CURRENT_TIMESTAMP
      `;
      
      await this.pool.query(query, [userId, featureName, isEnabled, reason]);
      return { success: true };
    } catch (error) {
      console.error('Error setting user flag:', error);
      throw error;
    }
  }

  async removeUserFlag(userId, featureName) {
    try {
      const query = `
        DELETE FROM user_feature_access 
        WHERE user_id = $1 AND feature_name = $2
      `;
      
      await this.pool.query(query, [userId, featureName]);
      return { success: true };
    } catch (error) {
      console.error('Error removing user flag:', error);
      throw error;
    }
  }

  async getGlobalFlags() {
    try {
      const query = `
        SELECT feature_name, is_enabled, reason, updated_at
        FROM user_feature_access 
        WHERE user_id IS NULL
        ORDER BY feature_name
      `;
      
      const result = await this.pool.query(query);
      return result.rows;
    } catch (error) {
      console.error('Error getting global flags:', error);
      throw error;
    }
  }

  async getDisabledUsers(featureName) {
    try {
      const query = `
        SELECT ufa.user_id, u.name, u.email, ufa.reason, ufa.updated_at
        FROM user_feature_access ufa
        JOIN users u ON ufa.user_id = u.user_id
        WHERE ufa.feature_name = $1 
          AND ufa.user_id IS NOT NULL
          AND ufa.is_enabled = false
        ORDER BY ufa.updated_at DESC
      `;
      
      const result = await this.pool.query(query, [featureName]);
      return result.rows;
    } catch (error) {
      console.error('Error getting disabled users:', error);
      throw error;
    }
  }
}

module.exports = FeatureFlagService;
