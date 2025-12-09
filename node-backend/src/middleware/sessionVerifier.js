const { getConnection } = require('../database/connection');
const jwt = require('jsonwebtoken');

/**
 * Middleware untuk verifikasi session PHP atau JWT token pada WebSocket connection
 * Digunakan saat handshake WebSocket untuk autentikasi user
 */
const sessionVerifier = async (socket, next) => {
  try {
    // Check for JWT token in auth header (prioritas pertama)
    const token = socket.handshake.auth?.token;
    
    if (token) {
      try {
        const jwtSecret = process.env.JWT_SECRET || 'your-secret-key-here';
        const decoded = jwt.verify(token, jwtSecret);
        
        // Attach user data ke socket
        socket.user = {
          userId: decoded.userId,
          email: decoded.email,
          role: decoded.role,
          name: decoded.name || 'User'
        };
        
        console.log(`[Session] ✓ JWT Authenticated: ${socket.user.name} (${socket.user.role}) - ID: ${socket.user.userId}`);
        return next();
      } catch (jwtError) {
        console.log('[Session] JWT verification failed:', jwtError.message);
        // Continue to check PHP session
      }
    }
    
    // Try PHP session verification
    // Extract cookies dari handshake headers
    const cookies = socket.handshake.headers.cookie;
    
    if (!cookies) {
      console.log('[Session] No cookies or JWT token - allowing anonymous access');
      socket.user = null;
      return next();
    }

    // Parse PHPSESSID dari cookie string
    // Format: "PHPSESSID=abc123; other_cookie=value"
    const phpSessionMatch = cookies.match(/PHPSESSID=([^;]+)/);
    
    if (!phpSessionMatch) {
      console.log('[Session] PHPSESSID not found in cookies - allowing anonymous access');
      socket.user = null;
      return next();
    }

    const sessionId = phpSessionMatch[1];
    console.log(`[Session] Verifying session: ${sessionId.substring(0, 8)}...`);

    // Query database untuk verify session
    const db = await getConnection();
    
    // Asumsi: PHP sessions disimpan di tabel `sessions` atau via file system
    // Untuk implementasi ini, kita cek langsung ke users berdasarkan session
    // Alternatif: Gunakan Redis untuk session storage yang lebih cepat
    
    // Query untuk mendapatkan user dari session
    // Note: Sesuaikan dengan implementasi session PHP kalian
    const sessionQuery = `
      SELECT u.user_id, u.email, u.role, u.name 
      FROM users u
      WHERE u.user_id IN (
        SELECT CAST(session_data AS INTEGER) 
        FROM sessions 
        WHERE session_id = $1 
        AND expires_at > NOW()
      )
      LIMIT 1
    `;

    // Fallback: Jika tidak ada tabel sessions, skip verification untuk development
    // PENTING: Untuk production, HARUS implement session verification yang proper!
    try {
      const result = await db.query(sessionQuery, [sessionId]);
      
      if (result.rows.length === 0) {
        console.log('[Session] Session not found or expired');
        return next(new Error('Unauthorized: Invalid or expired session'));
      }

      const user = result.rows[0];
      
      // Attach user data ke socket untuk digunakan di handlers
      socket.user = {
        userId: user.user_id,
        email: user.email,
        role: user.role,
        name: user.name
      };

      console.log(`[Session] ✓ Authenticated: ${user.name} (${user.role}) - ID: ${user.user_id}`);
      next();
      
    } catch (dbError) {
      // Fallback untuk development: Allow connection tanpa session verification
      console.warn('[Session] ⚠️ Session verification skipped (development mode)');
      console.warn('[Session] DB Error:', dbError.message);
      
      // TODO: Remove this fallback in production!
      socket.user = {
        userId: 1, // Mock user for development
        email: 'dev@test.com',
        role: 'BUYER',
        name: 'Development User'
      };
      
      next();
    }

  } catch (error) {
    console.error('[Session] Error during verification:', error);
    next(new Error('Unauthorized: Session verification failed'));
  }
};

module.exports = sessionVerifier;
