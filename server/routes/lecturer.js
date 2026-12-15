// server/routes/lecturer.js
// Lecturer-only routes. Every route in this file requires a logged-in
// lecturer: students get 403 Forbidden, anonymous users get 401.
//
// Stage 1 only has /ping (used to test role checks). Deck and quiz
// management routes are added in Stage 2.

const express = require('express');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');

const router = express.Router();

// Protect EVERY route below this line.
router.use(authenticate, requireRole('lecturer'));

// GET /api/lecturer/ping
router.get('/ping', (req, res) => {
  res.json({ message: 'Hello lecturer, you can use lecturer-only routes.', user: req.user });
});

module.exports = router;
