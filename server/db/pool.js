// server/db/pool.js
// Creates ONE shared MySQL connection pool for the whole app.
// A pool keeps a few connections open and reuses them, which is faster
// than opening a new connection for every request.
//
// Connection details come from the .env file (loaded in app.js).

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  // Return DATE/DATETIME columns as plain strings (e.g. '2026-12-15')
  // so dates are not shifted by time zones.
  dateStrings: true
});

module.exports = pool;
