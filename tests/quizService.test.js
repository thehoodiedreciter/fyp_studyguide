// tests/quizService.test.js
// Unit tests for quiz checking and scoring. No database needed.
// Run with: npm test

const { test } = require('node:test');
const assert = require('node:assert/strict');
const quiz = require('../server/services/quizService');
const HttpError = require('../server/services/httpError');

// Three sample questions shaped like database rows.
const QUESTIONS = [
  { questionId: 10, text: 'Q1', options: ['a', 'b', 'c', 'd'], correctIndex: 1, explanation: 'Because b.' },
  { questionId: 11, text: 'Q2', options: ['a', 'b', 'c', 'd'], correctIndex: 0, explanation: null },
  { questionId: 12, text: 'Q3', options: ['a', 'b', 'c', 'd'], correctIndex: 3, explanation: 'Because d.' }
];

test('checkAnswer gives instant feedback with the correct option and explanation', () => {
  assert.deepEqual(quiz.checkAnswer(QUESTIONS[0], 1), { correct: true, correctIndex: 1, explanation: 'Because b.' });
  assert.deepEqual(quiz.checkAnswer(QUESTIONS[0], 2), { correct: false, correctIndex: 1, explanation: 'Because b.' });
  assert.deepEqual(quiz.checkAnswer(QUESTIONS[1], 3), { correct: false, correctIndex: 0, explanation: null });
});

test('all correct scores 100', () => {
  const result = quiz.scoreQuiz(QUESTIONS, [
    { questionId: 10, selectedIndex: 1 },
    { questionId: 11, selectedIndex: 0 },
    { questionId: 12, selectedIndex: 3 }
  ]);
  assert.equal(result.score, 100);
  assert.equal(result.correctCount, 3);
  assert.equal(result.totalQuestions, 3);
});

test('all wrong scores 0', () => {
  const result = quiz.scoreQuiz(QUESTIONS, [
    { questionId: 10, selectedIndex: 0 },
    { questionId: 11, selectedIndex: 1 },
    { questionId: 12, selectedIndex: 2 }
  ]);
  assert.equal(result.score, 0);
  assert.equal(result.correctCount, 0);
});

test('partial score is a percentage rounded to 2 decimals (2 of 3 = 66.67)', () => {
  const result = quiz.scoreQuiz(QUESTIONS, [
    { questionId: 10, selectedIndex: 1 },
    { questionId: 11, selectedIndex: 0 },
    { questionId: 12, selectedIndex: 0 }
  ]);
  assert.equal(result.score, 66.67);
  assert.equal(quiz.percentage(1, 3), 33.33);
  assert.equal(quiz.percentage(1, 4), 25);
});

test('answers can arrive in any order; results follow quiz order', () => {
  const result = quiz.scoreQuiz(QUESTIONS, [
    { questionId: 12, selectedIndex: 3 },
    { questionId: 10, selectedIndex: 1 }
  ]);
  assert.deepEqual(result.results.map((r) => r.questionId), [10, 11, 12]);
});

test('unanswered questions count as wrong', () => {
  const result = quiz.scoreQuiz(QUESTIONS, [{ questionId: 10, selectedIndex: 1 }]);
  assert.equal(result.correctCount, 1);
  assert.equal(result.score, 33.33);
  const unanswered = result.results.find((r) => r.questionId === 11);
  assert.equal(unanswered.selectedIndex, null);
  assert.equal(unanswered.correct, false);
  assert.equal(quiz.scoreQuiz(QUESTIONS, []).score, 0);
});

test('a question from another quiz is rejected with 400', () => {
  assert.throws(
    () => quiz.scoreQuiz(QUESTIONS, [{ questionId: 999, selectedIndex: 0 }]),
    (err) => err instanceof HttpError && err.status === 400
  );
});

test('answering the same question twice is rejected with 400', () => {
  assert.throws(
    () => quiz.scoreQuiz(QUESTIONS, [
      { questionId: 10, selectedIndex: 1 },
      { questionId: 10, selectedIndex: 2 }
    ]),
    (err) => err instanceof HttpError && err.status === 400
  );
});

test('each result includes the correct option and explanation for review', () => {
  const result = quiz.scoreQuiz(QUESTIONS, [{ questionId: 10, selectedIndex: 2 }]);
  assert.deepEqual(result.results[0], {
    questionId: 10,
    selectedIndex: 2,
    correct: false,
    correctIndex: 1,
    explanation: 'Because b.'
  });
});

test('toStudentQuestion hides the correct answer and explanation', () => {
  const safe = quiz.toStudentQuestion(QUESTIONS[0]);
  assert.deepEqual(safe, { questionId: 10, text: 'Q1', options: ['a', 'b', 'c', 'd'] });
  assert.equal('correctIndex' in safe, false);
  assert.equal('explanation' in safe, false);
});
