const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');

// Login Admin
const loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email dan password wajib diisi'
      });
    }

    // Find admin user
    const result = await pool.query(
      'SELECT user_id, email, password, role, name, address, created_at FROM users WHERE email = $1 AND role = $2',
      [email, 'ADMIN']
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Email atau password salah'
      });
    }

    const admin = result.rows[0];

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, admin.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Email atau password salah'
      });
    }

    // Generate JWT
    const jwtSecret = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';
    const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '1h';

    const token = jwt.sign(
      {
        user_id: admin.user_id,
        email: admin.email,
        role: admin.role,
        name: admin.name
      },
      jwtSecret,
      { expiresIn: jwtExpiresIn }
    );

    return res.status(200).json({
      success: true,
      message: 'Login berhasil',
      data: {
        token,
        admin: {
          user_id: admin.user_id,
          email: admin.email,
          name: admin.name,
          role: admin.role
        }
      }
    });
  } catch (error) {
    console.error('Login admin error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat login'
    });
  }
};

// Verify Admin Token
const verifyAdmin = async (req, res) => {
  try {
    // req.admin already set by middleware
    return res.status(200).json({
      success: true,
      data: {
        admin: {
          user_id: req.admin.user_id,
          email: req.admin.email,
          name: req.admin.name,
          role: req.admin.role
        }
      }
    });
  } catch (error) {
    console.error('Verify admin error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat memverifikasi admin'
    });
  }
};

// Get All Users (with search, filter, pagination)
const getUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', role = '' } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);

    // Build query
    let query = 'SELECT user_id, email, role, name, address, balance, created_at, updated_at FROM users WHERE role != $1';
    const params = ['ADMIN'];
    let paramCount = 1;

    // Add search filter
    if (search) {
      paramCount++;
      query += ` AND (name ILIKE $${paramCount} OR email ILIKE $${paramCount})`;
      params.push(`%${search}%`);
    }

    // Add role filter
    if (role && (role === 'BUYER' || role === 'SELLER')) {
      paramCount++;
      query += ` AND role = $${paramCount}`;
      params.push(role);
    }

    // Get total count
    const countResult = await pool.query(query.replace('SELECT user_id, email, role, name, address, balance, created_at, updated_at', 'SELECT COUNT(*)'), params);
    const totalUsers = parseInt(countResult.rows[0].count);

    // Add pagination
    query += ` ORDER BY created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(parseInt(limit), offset);

    const result = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      data: {
        users: result.rows,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalUsers / parseInt(limit)),
          totalUsers,
          limit: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat mengambil data pengguna'
    });
  }
};

// Get User Feature Flags
const getUserFlags = async (req, res) => {
  try {
    const { userId } = req.params;

    // Check if user exists
    const userCheck = await pool.query(
      'SELECT user_id FROM users WHERE user_id = $1 AND role != $2',
      [userId, 'ADMIN']
    );

    if (userCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan'
      });
    }

    // Get user-specific flags
    const flagsResult = await pool.query(
      'SELECT feature_name, is_enabled, reason FROM user_feature_access WHERE user_id = $1',
      [userId]
    );

    // Default flags
    const flags = {
      checkout_enabled: true,
      chat_enabled: true,
      auction_enabled: true
    };

    // Override with user-specific flags
    flagsResult.rows.forEach(row => {
      flags[row.feature_name] = row.is_enabled;
    });

    return res.status(200).json({
      success: true,
      data: {
        flags,
        reasons: flagsResult.rows.filter(r => !r.is_enabled).map(r => ({
          feature: r.feature_name,
          reason: r.reason
        }))
      }
    });
  } catch (error) {
    console.error('Get user flags error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat mengambil feature flags'
    });
  }
};

// Update User Feature Flags
const updateUserFlags = async (req, res) => {
  try {
    const { userId } = req.params;
    const { flags, reason } = req.body;

    // Validate flags
    if (!flags || typeof flags !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'Flags tidak valid'
      });
    }

    // Check if user exists
    const userCheck = await pool.query(
      'SELECT user_id FROM users WHERE user_id = $1 AND role != $2',
      [userId, 'ADMIN']
    );

    if (userCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan'
      });
    }

    // Validate reason if disabling any flag
    const hasDisabledFlag = Object.values(flags).some(val => !val);
    if (hasDisabledFlag && (!reason || reason.length < 10)) {
      return res.status(400).json({
        success: false,
        message: 'Alasan wajib diisi minimal 10 karakter saat menonaktifkan fitur'
      });
    }

    // Update flags
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      for (const [featureName, isEnabled] of Object.entries(flags)) {
        if (['checkout_enabled', 'chat_enabled', 'auction_enabled'].includes(featureName)) {
          // Check if flag exists
          const existingFlag = await client.query(
            'SELECT access_id FROM user_feature_access WHERE user_id = $1 AND feature_name = $2',
            [userId, featureName]
          );

          if (existingFlag.rows.length > 0) {
            // Update existing flag
            await client.query(
              'UPDATE user_feature_access SET is_enabled = $1, reason = $2, updated_at = NOW() WHERE user_id = $3 AND feature_name = $4',
              [isEnabled, isEnabled ? null : reason, userId, featureName]
            );
          } else {
            // Insert new flag
            await client.query(
              'INSERT INTO user_feature_access (user_id, feature_name, is_enabled, reason, updated_at) VALUES ($1, $2, $3, $4, NOW())',
              [userId, featureName, isEnabled, isEnabled ? null : reason]
            );
          }
        }
      }

      await client.query('COMMIT');

      return res.status(200).json({
        success: true,
        message: 'Feature flags berhasil diperbarui'
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Update user flags error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat memperbarui feature flags'
    });
  }
};

// Get Global Feature Flags
const getGlobalFlags = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT feature_name, is_enabled, reason FROM user_feature_access WHERE user_id IS NULL'
    );

    // Default global flags
    const flags = {
      auction_enabled: true,
      chat_enabled: true,
      checkout_enabled: true
    };

    // Override with database values
    result.rows.forEach(row => {
      flags[row.feature_name] = row.is_enabled;
    });

    return res.status(200).json({
      success: true,
      data: {
        flags,
        reasons: result.rows.filter(r => !r.is_enabled).map(r => ({
          feature: r.feature_name,
          reason: r.reason
        }))
      }
    });
  } catch (error) {
    console.error('Get global flags error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat mengambil global flags'
    });
  }
};

// Update Global Feature Flags
const updateGlobalFlags = async (req, res) => {
  try {
    const { flags, reason } = req.body;

    // Validate flags
    if (!flags || typeof flags !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'Flags tidak valid'
      });
    }

    // Validate reason if disabling any flag
    const hasDisabledFlag = Object.values(flags).some(val => !val);
    if (hasDisabledFlag && (!reason || reason.length < 20)) {
      return res.status(400).json({
        success: false,
        message: 'Alasan wajib diisi minimal 20 karakter saat menonaktifkan fitur global'
      });
    }

    // Update flags
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      for (const [featureName, isEnabled] of Object.entries(flags)) {
        if (['checkout_enabled', 'chat_enabled', 'auction_enabled'].includes(featureName)) {
          // Check if global flag exists
          const existingFlag = await client.query(
            'SELECT access_id FROM user_feature_access WHERE user_id IS NULL AND feature_name = $1',
            [featureName]
          );

          if (existingFlag.rows.length > 0) {
            // Update existing flag
            await client.query(
              'UPDATE user_feature_access SET is_enabled = $1, reason = $2, updated_at = NOW() WHERE user_id IS NULL AND feature_name = $3',
              [isEnabled, isEnabled ? null : reason, featureName]
            );
          } else {
            // Insert new flag
            await client.query(
              'INSERT INTO user_feature_access (user_id, feature_name, is_enabled, reason, updated_at) VALUES (NULL, $1, $2, $3, NOW())',
              [featureName, isEnabled, isEnabled ? null : reason]
            );
          }
        }
      }

      await client.query('COMMIT');

      return res.status(200).json({
        success: true,
        message: 'Global feature flags berhasil diperbarui'
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Update global flags error:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat memperbarui global flags'
    });
  }
};

module.exports = {
  loginAdmin,
  verifyAdmin,
  getUsers,
  getUserFlags,
  updateUserFlags,
  getGlobalFlags,
  updateGlobalFlags
};
