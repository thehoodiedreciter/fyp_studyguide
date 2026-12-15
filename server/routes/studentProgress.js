// server/routes/studentProgress.js
// Student: progress per course (FR12), for the LOGGED-IN student only.
// The student ID always comes from the login token, never from the request.
//
// GET /progress?courseCode=
//   -> { today, courses: [{ courseCode, title, department,
//                           cardsStudied, cardsDue, cardsMastered,
//                           quizzes: [{ quizId, title, attempts, bestScore, lastScore, lastAttemptAt }] }] }

const express = require('express');
const data = require('../db/dataAccess');
const v = require('../services/validation');
const leitner = require('../services/leitnerService');
const { MASTERED_BOX } = require('../config/leitner');

const router = express.Router();

router.get('/progress', async (req, res) => {
  const { courseCode } = v.assertValid(v.validateSearch({ courseCode: req.query.courseCode }));
  const userId = req.user.userId;
  const today = leitner.today();

  const cardRows = await data.getCardProgressByCourse(userId, today, MASTERED_BOX, courseCode);
  const quizRows = await data.getQuizProgress(userId, courseCode);

  // Merge both lists into one entry per course.
  const byCourse = new Map();
  function courseEntry(code, title, department) {
    if (!byCourse.has(code)) {
      byCourse.set(code, {
        courseCode: code,
        title,
        department,
        cardsStudied: 0,
        cardsDue: 0,
        cardsMastered: 0,
        quizzes: []
      });
    }
    return byCourse.get(code);
  }

  for (const row of cardRows) {
    const entry = courseEntry(row.courseCode, row.title, row.department);
    entry.cardsStudied = Number(row.cardsStudied);
    entry.cardsDue = Number(row.cardsDue);
    entry.cardsMastered = Number(row.cardsMastered);
  }

  for (const row of quizRows) {
    const entry = courseEntry(row.courseCode, row.courseTitle, row.department);
    entry.quizzes.push({
      quizId: row.quizId,
      title: row.title,
      attempts: Number(row.attempts),
      bestScore: row.bestScore,
      lastScore: row.lastScore,
      lastAttemptAt: row.lastAttemptAt
    });
  }

  const courses = [...byCourse.values()].sort((a, b) => a.courseCode.localeCompare(b.courseCode));
  res.json({ today, courses });
});

module.exports = router;
