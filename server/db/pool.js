// server/db/pool.js
// Creates ONE shared MySQL connection pool for the whole app.
// A pool keeps a few connections open and reuses them, which is faster
// than opening a new connection for every request.
//
// Connection details come from the .env file (loaded in app.js).

const mysql = require('mysql2/promise');

// MySQL 8 logs in with "caching_sha2_password". Without TLS, the client
// must fetch the server's public key to send the password. That is only
// safe when the database is on this same computer, so we allow it for
// localhost only.
const isLocalDatabase = ['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST);

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  allowPublicKeyRetrieval: isLocalDatabase,
  waitForConnections: true,
  connectionLimit: 10,
  // Return DATE/DATETIME columns as plain strings (e.g. '2026-12-15')
  // so dates are not shifted by time zones.
  dateStrings: true,
  // Return DECIMAL columns (such as quiz scores) as numbers, not strings.
  decimalNumbers: true
});

module.exports = pool;
