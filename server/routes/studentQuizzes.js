// server/routes/studentQuizzes.js
// Student: taking quizzes (FR11).
//
// GET  /quizzes/:quizId                                questions WITHOUT answers
// POST /quizzes/:quizId/questions/:questionId/check    { selectedIndex } -> instant feedback
// POST /quizzes/:quizId/submit                         { answers } -> score is recomputed and stored

const express = require('express');
const data = require('../db/dataAccess');
const HttpError = require('../services/httpError');
const v = require('../services/validation');
const quizService = require('../services/quizService');

const router = express.Router();

/** Load a published quiz or throw 404 (drafts look like they do not exist). */
async function loadPublishedQuiz(rawId) {
  const quizId = v.parseId(rawId, 'Quiz ID');
  const quiz = await data.findPublishedQuiz(quizId);
  if (!quiz) throw new HttpError(404, 'Quiz not found.');
  return quiz;
}

/** Quiz fields that are fine to show a student. */
function studentQuiz(quiz) {
  return {
    quizId: quiz.quizId,
    title: quiz.title,
    courseCode: quiz.courseCode,
    courseTitle: quiz.courseTitle,
    department: quiz.department,
    questionCount: quiz.questionCount
  };
}

router.get('/quizzes/:quizId', async (req, res) => {
  const quiz = await loadPublishedQuiz(req.params.quizId);
  const questions = await data.listQuestionsByQuiz(quiz.quizId);
  res.json({
    quiz: studentQuiz(quiz),
    questions: questions.map(quizService.toStudentQuestion)
  });
});

router.post('/quizzes/:quizId/questions/:questionId/check', async (req, res) => {
  const quiz = await loadPublishedQuiz(req.params.quizId);
  const questionId = v.parseId(req.params.questionId, 'Question ID');
  const { selectedIndex } = v.assertValid(v.validateSelectedIndex(req.body));

  const question = await data.findQuestionInQuiz(questionId, quiz.quizId);
  if (!question) throw new HttpError(404, 'Question not found in this quiz.');

  res.json({ questionId, selectedIndex, ...quizService.checkAnswer(question, selectedIndex) });
});

router.post('/quizzes/:quizId/submit', async (req, res) => {
  const quiz = await loadPublishedQuiz(req.params.quizId);
  const { answers } = v.assertValid(v.validateAnswers(req.body));

  const questions = await data.listQuestionsByQuiz(quiz.quizId);
  if (questions.length === 0) throw new HttpError(409, 'This quiz has no questions.');

  // The score is worked out here from the database, never trusted from the browser.
  const outcome = quizService.scoreQuiz(questions, answers);
  const attemptId = await data.createQuizAttempt(quiz.quizId, req.user.userId, outcome.score);

  res.status(201).json({ attemptId, quizId: quiz.quizId, ...outcome });
});

module.exports = router;
