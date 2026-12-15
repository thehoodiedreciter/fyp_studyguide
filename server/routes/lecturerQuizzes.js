// server/routes/lecturerQuizzes.js
// Lecturer: quizzes, questions and anonymous results (FR5, FR6, FR7).
// Mounted under /api/lecturer by routes/lecturer.js, which already checks
// that the user is a logged-in lecturer.
//
// GET    /quizzes                        my quizzes
// POST   /quizzes                        create a quiz (always starts as draft)
// GET    /quizzes/:quizId                one of my quizzes with its questions
// PUT    /quizzes/:quizId                edit course and title
// PATCH  /quizzes/:quizId/status         publish or unpublish
// DELETE /quizzes/:quizId                delete a quiz, its questions and attempts
// POST   /quizzes/:quizId/questions      add a question
// PUT    /questions/:questionId          edit a question
// DELETE /questions/:questionId          delete a question
// GET    /results                        anonymous summaries for all my quizzes
// GET    /quizzes/:quizId/results        anonymous summary for one quiz

const express = require('express');
const data = require('../db/dataAccess');
const HttpError = require('../services/httpError');
const v = require('../services/validation');
const own = require('../services/ownershipService');

const router = express.Router();

// Fields of a question that a lecturer sees (includes the answer).
function lecturerQuestion(q) {
  return {
    questionId: q.questionId,
    quizId: q.quizId,
    text: q.text,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation
  };
}

// ---------------------------------------------------------------------
// Quizzes
// ---------------------------------------------------------------------

router.get('/quizzes', async (req, res) => {
  const quizzes = await data.listQuizzesByCreator(req.user.userId);
  res.json({ quizzes });
});

router.post('/quizzes', async (req, res) => {
  const value = v.assertValid(v.validateDeckOrQuiz(req.body));
  if (value.status === 'published') {
    throw new HttpError(409, 'A new quiz has no questions yet. Save it as a draft, add questions, then publish it.');
  }
  await own.assertCourseExists(value.courseCode);

  const quizId = await data.createQuiz({
    courseCode: value.courseCode,
    title: value.title,
    status: 'draft',
    createdBy: req.user.userId
  });
  res.status(201).json({ quiz: await data.findQuizById(quizId) });
});

router.get('/quizzes/:quizId', async (req, res) => {
  const quizId = v.parseId(req.params.quizId, 'Quiz ID');
  const quiz = await own.loadOwnQuiz(quizId, req.user.userId);
  const questions = (await data.listQuestionsByQuiz(quizId)).map(lecturerQuestion);
  res.json({ quiz, questions });
});

router.put('/quizzes/:quizId', async (req, res) => {
  const quizId = v.parseId(req.params.quizId, 'Quiz ID');
  const value = v.assertValid(v.validateDeckOrQuiz(req.body));
  await own.loadOwnQuiz(quizId, req.user.userId);
  await own.assertCourseExists(value.courseCode);

  await data.updateQuiz(quizId, { courseCode: value.courseCode, title: value.title });
  res.json({ quiz: await data.findQuizById(quizId) });
});

router.patch('/quizzes/:quizId/status', async (req, res) => {
  const quizId = v.parseId(req.params.quizId, 'Quiz ID');
  const { status } = v.assertValid(v.validateStatus(req.body));
  const quiz = await own.loadOwnQuiz(quizId, req.user.userId);

  if (status === 'published' && quiz.questionCount === 0) {
    throw new HttpError(409, 'Add at least one question before publishing this quiz.');
  }
  await data.setQuizStatus(quizId, status);
  res.json({ quiz: await data.findQuizById(quizId) });
});

router.delete('/quizzes/:quizId', async (req, res) => {
  const quizId = v.parseId(req.params.quizId, 'Quiz ID');
  await own.loadOwnQuiz(quizId, req.user.userId);
  await data.deleteQuiz(quizId);
  res.json({ message: 'Quiz deleted.', quizId });
});

// ---------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------

router.post('/quizzes/:quizId/questions', async (req, res) => {
  const quizId = v.parseId(req.params.quizId, 'Quiz ID');
  const value = v.assertValid(v.validateQuestion(req.body));
  await own.loadOwnQuiz(quizId, req.user.userId);

  const question = await data.createQuestion(quizId, value);
  res.status(201).json({ question: lecturerQuestion(question) });
});

router.put('/questions/:questionId', async (req, res) => {
  const questionId = v.parseId(req.params.questionId, 'Question ID');
  const value = v.assertValid(v.validateQuestion(req.body));
  const existing = await own.loadOwnQuestion(questionId, req.user.userId);

  await data.updateQuestion(questionId, value);
  res.json({ question: lecturerQuestion({ ...value, questionId, quizId: existing.quizId }) });
});

router.delete('/questions/:questionId', async (req, res) => {
  const questionId = v.parseId(req.params.questionId, 'Question ID');
  const question = await own.loadOwnQuestion(questionId, req.user.userId);

  // Students must never see an empty published quiz.
  if (question.quizStatus === 'published') {
    const quiz = await data.findQuizById(question.quizId);
    if (quiz.questionCount <= 1) {
      throw new HttpError(409, 'This is the last question of a published quiz. Unpublish the quiz first, or add another question.');
    }
  }
  await data.deleteQuestion(questionId);
  res.json({ message: 'Question deleted.', questionId });
});

// ---------------------------------------------------------------------
// Results: anonymous summaries only (no student names or IDs)
// ---------------------------------------------------------------------

router.get('/results', async (req, res) => {
  const results = await data.listResultSummariesByCreator(req.user.userId);
  res.json({ results });
});

router.get('/quizzes/:quizId/results', async (req, res) => {
  const quizId = v.parseId(req.params.quizId, 'Quiz ID');
  await own.loadOwnQuiz(quizId, req.user.userId);
  const result = await data.getQuizResultSummary(quizId);
  res.json({ result });
});

module.exports = router;
