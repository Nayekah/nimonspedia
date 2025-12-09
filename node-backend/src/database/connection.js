// Modul koneksi database PostgreSQL
// Menggunakan pool agar koneksi efisien dan dapat digunakan bersama

const { Pool } = require('pg');

let pool = null;

// Fungsi untuk mendapatkan instance pool koneksi database
const getConnection = () => {
  if (!pool) {
    pool = new Pool({
      host: process.env.DB_HOST || 'db',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'awsoutage2025',
      user: process.env.DB_USER || 'reze',
      password: process.env.DB_PASSWORD || 'reze123',
      max: 20, // Maksimal jumlah client dalam pool
      idleTimeoutMillis: 30000, // Waktu idle sebelum koneksi ditutup
      connectionTimeoutMillis: 2000, // Timeout saat mencoba koneksi
    });

    // Event saat berhasil koneksi ke database
    pool.on('connect', () => {
      console.log('[Database] Terhubung ke PostgreSQL');
    });

    // Event jika terjadi error pada client yang idle
    pool.on('error', (err) => {
      console.error('[Database] Error tak terduga pada client idle', err);
    });
  }

  return pool;
};

module.exports = { getConnection };
