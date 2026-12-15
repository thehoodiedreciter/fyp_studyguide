// server/services/quizService.js
// Quiz checking and scoring. Pure functions (no database), easy to test.
//
// A "question" here looks like the database row:
//   { questionId, text, options: [4 strings], correctIndex, explanation }
// An "answer" is what the student sends:
//   { questionId, selectedIndex }

const HttpError = require('./httpError');

/**
 * Check one answer for instant feedback.
 * @returns {{ correct: boolean, correctIndex: number, explanation: string|null }}
 */
function checkAnswer(question, selectedIndex) {
  return {
    correct: selectedIndex === question.correctIndex,
    correctIndex: question.correctIndex,
    explanation: question.explanation || null
  };
}

/** Percentage rounded to 2 decimal places, e.g. 2 of 3 -> 66.67. */
function percentage(correctCount, totalQuestions) {
  if (totalQuestions === 0) return 0;
  return Math.round((correctCount / totalQuestions) * 10000) / 100;
}

/**
 * Score a finished quiz. The score is always worked out from the questions
 * stored in the database, never from anything the browser claims.
 *
 * - Unanswered questions count as wrong.
 * - An answer for a question that is not in this quiz, or the same question
 *   answered twice, is rejected with 400.
 *
 * @param {object[]} questions all questions of the quiz (from the database)
 * @param {object[]} answers   [{ questionId, selectedIndex }] (already shape-checked)
 */
function scoreQuiz(questions, answers) {
  // Map questionId -> selectedIndex, checking for unknown or repeated questions.
  const chosen = new Map();
  const validIds = new Set(questions.map((q) => q.questionId));

  for (const answer of answers) {
    if (!validIds.has(answer.questionId)) {
      throw new HttpError(400, `Question ${answer.questionId} is not part of this quiz.`);
    }
    if (chosen.has(answer.questionId)) {
      throw new HttpError(400, `Question ${answer.questionId} was answered more than once.`);
    }
    chosen.set(answer.questionId, answer.selectedIndex);
  }

  // Mark every question in the quiz (in quiz order).
  const results = questions.map((question) => {
    const selectedIndex = chosen.has(question.questionId) ? chosen.get(question.questionId) : null;
    return {
      questionId: question.questionId,
      selectedIndex,
      ...checkAnswer(question, selectedIndex)
    };
  });

  const correctCount = results.filter((r) => r.correct).length;
  return {
    correctCount,
    totalQuestions: questions.length,
    score: percentage(correctCount, questions.length),
    results
  };
}

/** The version of a question that is safe to show before answering. */
function toStudentQuestion(question) {
  return {
    questionId: question.questionId,
    text: question.text,
    options: question.options
  };
}

module.exports = { checkAnswer, percentage, scoreQuiz, toStudentQuestion };
