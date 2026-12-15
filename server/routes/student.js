// server/routes/student.js
// All student routes, mounted at /api/student.
// Every request here must come from a logged-in STUDENT:
//   no/invalid token -> 401, lecturer token -> 403.

const express = require('express');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const browseRoutes = require('./studentBrowse');
const studyRoutes = require('./studentStudy');
const quizRoutes = require('./studentQuizzes');
const progressRoutes = require('./studentProgress');

const router = express.Router();

// Protect EVERY route below this line.
router.use(authenticate, requireRole('student'));

router.use(browseRoutes);
router.use(studyRoutes);
router.use(quizRoutes);
router.use(progressRoutes);

module.exports = router;
