// server/routes/lecturer.js
// All lecturer routes, mounted at /api/lecturer.
// Every request here must come from a logged-in LECTURER:
//   no/invalid token -> 401, student token -> 403.

const express = require('express');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const deckRoutes = require('./lecturerDecks');
const quizRoutes = require('./lecturerQuizzes');

const router = express.Router();

// Protect EVERY route below this line.
router.use(authenticate, requireRole('lecturer'));

// GET /api/lecturer/ping (simple check that role protection works)
router.get('/ping', (req, res) => {
  res.json({ message: 'Hello lecturer, you can use lecturer-only routes.', user: req.user });
});

router.use(deckRoutes);
router.use(quizRoutes);

module.exports = router;
