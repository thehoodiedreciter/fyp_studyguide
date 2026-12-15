// server/routes/studentBrowse.js
// Student: browse and search PUBLISHED decks and quizzes (FR9).
//
// GET /decks?department=&courseCode=&q=
// GET /quizzes?department=&courseCode=&q=
//   department  exact department name (optional)
//   courseCode  part of a course code, e.g. "CSC 3" (optional)
//   q           part of the title (optional)

const express = require('express');
const data = require('../db/dataAccess');
const v = require('../services/validation');

const router = express.Router();

router.get('/decks', async (req, res) => {
  const filters = v.assertValid(v.validateSearch(req.query));
  const decks = await data.searchPublishedDecks(filters);
  res.json({ decks });
});

router.get('/quizzes', async (req, res) => {
  const filters = v.assertValid(v.validateSearch(req.query));
  const quizzes = await data.searchPublishedQuizzes(filters);
  res.json({ quizzes });
});

module.exports = router;
