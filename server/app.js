// server/app.js
// Entry point of the back end.
//   - loads settings from .env
//   - sets up Express (JSON parsing, static files in public/, API routes)
//   - starts the server when run with "npm start"
//
// The app is also exported so the automated tests can start it themselves.

const path = require('path');

// 1. Load .env from the project root BEFORE anything reads process.env.
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// 2. Stop early with a clear message if a setting is missing.
//    (DB_PASSWORD may be empty on some local MySQL installs, so it only
//    has to be present, not filled in.)
const REQUIRED_SETTINGS = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET', 'LECTURER_INVITE_CODE'];
const missing = REQUIRED_SETTINGS.filter((name) => !process.env[name] || process.env[name].trim() === '');
if (process.env.DB_PASSWORD === undefined) missing.push('DB_PASSWORD');
if (missing.length > 0) {
  throw new Error(
    `Missing settings in .env: ${missing.join(', ')}. Copy .env.example to .env and fill them in.`
  );
}

const express = require('express');
const pool = require('./db/pool');
const authRoutes = require('./routes/auth');
const lecturerRoutes = require('./routes/lecturer');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Do not advertise that the server runs Express.
app.disable('x-powered-by');

// Read JSON request bodies into req.body.
app.use(express.json({ limit: '100kb' }));

// Serve the front-end files (HTML, CSS, JS) from public/.
app.use(express.static(path.join(__dirname, '..', 'public')));

// API routes.
app.use('/api/auth', authRoutes);
app.use('/api/lecturer', lecturerRoutes);

// Unknown API routes -> 404, then the shared error handler.
app.use('/api', notFound);
app.use(errorHandler);

// 3. Start listening only when this file is run directly (npm start),
//    not when it is imported by the tests.
if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;

  // Check the database connection first so problems are reported clearly.
  pool.query('SELECT 1')
    .then(() => {
      app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
      });
    })
    .catch((err) => {
      console.error('Could not connect to MySQL. Check the DB_* settings in .env and that schema.sql has been run.');
      console.error(err.message);
      process.exit(1);
    });
}

module.exports = app;
