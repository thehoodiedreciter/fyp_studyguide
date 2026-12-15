// server/db/dataAccess.js
// Data access module: ALL SQL in the app lives in this file.
//
// Rules:
//   - Always use "?" placeholders (parameterised queries). Never join
//     user input into an SQL string; this prevents SQL injection.
//   - Only functions that need the password hash may select it.
//   - Functions return plain objects/arrays; the routes decide what
//     status code to send.

const pool = require('./pool');

// Columns that are safe to send to the browser (no passwordHash).
const PUBLIC_USER_COLUMNS = 'userId, fullName, role, loginId';

/** Run a query and return just the rows. */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/** Run a query and return the first row, or null. */
async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

/**
 * Escape % and _ so a user's search text is matched literally inside LIKE.
 * Example: '50%' -> '%50\%%'
 */
function likeContains(text) {
  return `%${text.replace(/[\\%_]/g, '\\$&')}%`;
}

// =====================================================================
// Users
// =====================================================================

/** Find a user by login ID, INCLUDING the password hash (login only). */
function findUserByLoginId(loginId) {
  return queryOne(
    `SELECT ${PUBLIC_USER_COLUMNS}, passwordHash FROM users WHERE loginId = ?`,
    [loginId]
  );
}

/** Find a user by ID, WITHOUT the password hash. */
function findUserById(userId) {
  return queryOne(`SELECT ${PUBLIC_USER_COLUMNS} FROM users WHERE userId = ?`, [userId]);
}

/** Insert a new user and return the safe (public) user object. */
async function createUser({ fullName, role, loginId, passwordHash }) {
  const [result] = await pool.execute(
    'INSERT INTO users (fullName, role, loginId, passwordHash) VALUES (?, ?, ?, ?)',
    [fullName, role, loginId, passwordHash]
  );
  return { userId: result.insertId, fullName, role, loginId };
}

/**
 * Delete a user by login ID. Used only by the automated tests to clean up.
 * Their own decks and quizzes are deleted first (cards, questions, progress
 * and attempts follow through ON DELETE CASCADE).
 */
async function deleteUserByLoginId(loginId) {
  const user = await queryOne('SELECT userId FROM users WHERE loginId = ?', [loginId]);
  if (!user) return 0;
  await pool.execute('DELETE FROM decks WHERE createdBy = ?', [user.userId]);
  await pool.execute('DELETE FROM quizzes WHERE createdBy = ?', [user.userId]);
  const [result] = await pool.execute('DELETE FROM users WHERE userId = ?', [user.userId]);
  return result.affectedRows;
}

// =====================================================================
// Courses
// =====================================================================

/** All courses, optionally for one department, ordered for display. */
function listCourses(department = null) {
  if (department) {
    return query(
      'SELECT courseCode, title, department FROM courses WHERE department = ? ORDER BY courseCode',
      [department]
    );
  }
  return query('SELECT courseCode, title, department FROM courses ORDER BY department, courseCode');
}

/** Does this course exist? */
async function courseExists(courseCode) {
  const row = await queryOne('SELECT 1 AS found FROM courses WHERE courseCode = ?', [courseCode]);
  return row !== null;
}

// =====================================================================
// Decks and cards
// =====================================================================

// Deck columns plus course details and number of cards.
const DECK_SELECT = `
  SELECT d.deckId, d.courseCode, c.title AS courseTitle, c.department,
         d.title, d.status, d.createdBy,
         (SELECT COUNT(*) FROM cards ca WHERE ca.deckId = d.deckId) AS cardCount
  FROM decks d
  JOIN courses c ON c.courseCode = d.courseCode`;

/** Decks created by one lecturer. */
function listDecksByCreator(userId) {
  return query(`${DECK_SELECT} WHERE d.createdBy = ? ORDER BY d.courseCode, d.title`, [userId]);
}

/** One deck (any status), or null. */
function findDeckById(deckId) {
  return queryOne(`${DECK_SELECT} WHERE d.deckId = ?`, [deckId]);
}

/** One PUBLISHED deck, or null. */
function findPublishedDeck(deckId) {
  return queryOne(`${DECK_SELECT} WHERE d.deckId = ? AND d.status = 'published'`, [deckId]);
}

/** Create a deck and return its new ID. */
async function createDeck({ courseCode, title, status, createdBy }) {
  const [result] = await pool.execute(
    'INSERT INTO decks (courseCode, title, status, createdBy) VALUES (?, ?, ?, ?)',
    [courseCode, title, status, createdBy]
  );
  return result.insertId;
}

function updateDeck(deckId, { courseCode, title }) {
  return pool.execute('UPDATE decks SET courseCode = ?, title = ? WHERE deckId = ?', [courseCode, title, deckId]);
}

function setDeckStatus(deckId, status) {
  return pool.execute('UPDATE decks SET status = ? WHERE deckId = ?', [status, deckId]);
}

/** Delete a deck; its cards (and their progress) are removed by CASCADE. */
function deleteDeck(deckId) {
  return pool.execute('DELETE FROM decks WHERE deckId = ?', [deckId]);
}

function listCardsByDeck(deckId) {
  return query('SELECT cardId, deckId, front, back FROM cards WHERE deckId = ? ORDER BY cardId', [deckId]);
}

/** One card together with its deck's owner and status, or null. */
function findCardById(cardId) {
  return queryOne(
    `SELECT ca.cardId, ca.deckId, ca.front, ca.back, d.createdBy, d.status AS deckStatus
     FROM cards ca JOIN decks d ON d.deckId = ca.deckId
     WHERE ca.cardId = ?`,
    [cardId]
  );
}

/** One card that belongs to a PUBLISHED deck, or null. */
function findPublishedCard(cardId) {
  return queryOne(
    `SELECT ca.cardId, ca.deckId, ca.front, ca.back
     FROM cards ca JOIN decks d ON d.deckId = ca.deckId
     WHERE ca.cardId = ? AND d.status = 'published'`,
    [cardId]
  );
}

async function createCard(deckId, { front, back }) {
  const [result] = await pool.execute(
    'INSERT INTO cards (deckId, front, back) VALUES (?, ?, ?)',
    [deckId, front, back]
  );
  return { cardId: result.insertId, deckId, front, back };
}

function updateCard(cardId, { front, back }) {
  return pool.execute('UPDATE cards SET front = ?, back = ? WHERE cardId = ?', [front, back, cardId]);
}

function deleteCard(cardId) {
  return pool.execute('DELETE FROM cards WHERE cardId = ?', [cardId]);
}

// =====================================================================
// Quizzes and questions
// =====================================================================

// Quiz columns plus course details and number of questions.
const QUIZ_SELECT = `
  SELECT q.quizId, q.courseCode, c.title AS courseTitle, c.department,
         q.title, q.status, q.createdBy,
         (SELECT COUNT(*) FROM questions qu WHERE qu.quizId = q.quizId) AS questionCount
  FROM quizzes q
  JOIN courses c ON c.courseCode = q.courseCode`;

function listQuizzesByCreator(userId) {
  return query(`${QUIZ_SELECT} WHERE q.createdBy = ? ORDER BY q.courseCode, q.title`, [userId]);
}

function findQuizById(quizId) {
  return queryOne(`${QUIZ_SELECT} WHERE q.quizId = ?`, [quizId]);
}

function findPublishedQuiz(quizId) {
  return queryOne(`${QUIZ_SELECT} WHERE q.quizId = ? AND q.status = 'published'`, [quizId]);
}

async function createQuiz({ courseCode, title, status, createdBy }) {
  const [result] = await pool.execute(
    'INSERT INTO quizzes (courseCode, title, status, createdBy) VALUES (?, ?, ?, ?)',
    [courseCode, title, status, createdBy]
  );
  return result.insertId;
}

function updateQuiz(quizId, { courseCode, title }) {
  return pool.execute('UPDATE quizzes SET courseCode = ?, title = ? WHERE quizId = ?', [courseCode, title, quizId]);
}

function setQuizStatus(quizId, status) {
  return pool.execute('UPDATE quizzes SET status = ? WHERE quizId = ?', [status, quizId]);
}

/** Delete a quiz; its questions and attempts are removed by CASCADE. */
function deleteQuiz(quizId) {
  return pool.execute('DELETE FROM quizzes WHERE quizId = ?', [quizId]);
}

/** All questions of a quiz, INCLUDING correct answers (server use only). */
function listQuestionsByQuiz(quizId) {
  return query(
    `SELECT questionId, quizId, text, options, correctIndex, explanation
     FROM questions WHERE quizId = ? ORDER BY questionId`,
    [quizId]
  );
}

/** One question together with its quiz's owner and status, or null. */
function findQuestionById(questionId) {
  return queryOne(
    `SELECT qu.questionId, qu.quizId, qu.text, qu.options, qu.correctIndex, qu.explanation,
            q.createdBy, q.status AS quizStatus
     FROM questions qu JOIN quizzes q ON q.quizId = qu.quizId
     WHERE qu.questionId = ?`,
    [questionId]
  );
}

/** One question that belongs to the given quiz, or null. */
function findQuestionInQuiz(questionId, quizId) {
  return queryOne(
    `SELECT questionId, quizId, text, options, correctIndex, explanation
     FROM questions WHERE questionId = ? AND quizId = ?`,
    [questionId, quizId]
  );
}

async function createQuestion(quizId, { text, options, correctIndex, explanation }) {
  const [result] = await pool.execute(
    'INSERT INTO questions (quizId, text, options, correctIndex, explanation) VALUES (?, ?, ?, ?, ?)',
    [quizId, text, JSON.stringify(options), correctIndex, explanation]
  );
  return { questionId: result.insertId, quizId, text, options, correctIndex, explanation };
}

function updateQuestion(questionId, { text, options, correctIndex, explanation }) {
  return pool.execute(
    'UPDATE questions SET text = ?, options = ?, correctIndex = ?, explanation = ? WHERE questionId = ?',
    [text, JSON.stringify(options), correctIndex, explanation, questionId]
  );
}

function deleteQuestion(questionId) {
  return pool.execute('DELETE FROM questions WHERE questionId = ?', [questionId]);
}

// =====================================================================
// Quiz results for lecturers: ANONYMOUS summaries only.
// These queries never select userId or any student details.
// =====================================================================

const RESULT_SELECT = `
  SELECT q.quizId, q.title, q.courseCode, q.status,
         COUNT(a.attemptId)  AS attempts,
         ROUND(AVG(a.score), 2) AS averageScore,
         MAX(a.score)        AS highestScore,
         MIN(a.score)        AS lowestScore
  FROM quizzes q
  LEFT JOIN quiz_attempts a ON a.quizId = q.quizId`;

function getQuizResultSummary(quizId) {
  return queryOne(
    `${RESULT_SELECT} WHERE q.quizId = ? GROUP BY q.quizId, q.title, q.courseCode, q.status`,
    [quizId]
  );
}

function listResultSummariesByCreator(userId) {
  return query(
    `${RESULT_SELECT} WHERE q.createdBy = ?
     GROUP BY q.quizId, q.title, q.courseCode, q.status
     ORDER BY q.courseCode, q.title`,
    [userId]
  );
}

// =====================================================================
// Student: browsing and searching published content
// =====================================================================

/**
 * Build the WHERE part for searching published decks or quizzes.
 * @param {string} alias table alias ('d' for decks, 'q' for quizzes)
 */
function buildSearchFilter(alias, { department, courseCode, q }) {
  const conditions = [`${alias}.status = 'published'`];
  const params = [];
  if (department) {
    conditions.push('c.department = ?');
    params.push(department);
  }
  if (courseCode) {
    conditions.push(`${alias}.courseCode LIKE ?`);
    params.push(likeContains(courseCode));
  }
  if (q) {
    conditions.push(`${alias}.title LIKE ?`);
    params.push(likeContains(q));
  }
  return { where: conditions.join(' AND '), params };
}

/** Published decks matching the filters (all filters optional). */
function searchPublishedDecks(filters) {
  const { where, params } = buildSearchFilter('d', filters);
  return query(
    `SELECT d.deckId, d.title, d.courseCode, c.title AS courseTitle, c.department,
            (SELECT COUNT(*) FROM cards ca WHERE ca.deckId = d.deckId) AS cardCount
     FROM decks d JOIN courses c ON c.courseCode = d.courseCode
     WHERE ${where}
     ORDER BY c.department, d.courseCode, d.title`,
    params
  );
}

/** Published quizzes matching the filters (all filters optional). */
function searchPublishedQuizzes(filters) {
  const { where, params } = buildSearchFilter('q', filters);
  return query(
    `SELECT q.quizId, q.title, q.courseCode, c.title AS courseTitle, c.department,
            (SELECT COUNT(*) FROM questions qu WHERE qu.quizId = q.quizId) AS questionCount
     FROM quizzes q JOIN courses c ON c.courseCode = q.courseCode
     WHERE ${where}
     ORDER BY c.department, q.courseCode, q.title`,
    params
  );
}

// =====================================================================
// Student: Leitner card progress
// =====================================================================

/**
 * Cards in a deck that are due for this student today:
 * cards never reviewed (no progress row = new, Box 1, due now) plus cards
 * whose dueDate is today or earlier.
 */
function listDueCards(userId, deckId, today, firstBox) {
  return query(
    `SELECT ca.cardId, ca.front, ca.back,
            COALESCE(cp.box, ?) AS box,
            cp.dueDate
     FROM cards ca
     LEFT JOIN card_progress cp ON cp.cardId = ca.cardId AND cp.userId = ?
     WHERE ca.deckId = ? AND (cp.dueDate IS NULL OR cp.dueDate <= ?)
     ORDER BY box, ca.cardId`,
    [firstBox, userId, deckId, today]
  );
}

/** A student's progress row for one card, or null if never reviewed. */
function findCardProgress(userId, cardId) {
  return queryOne(
    'SELECT userId, cardId, box, dueDate FROM card_progress WHERE userId = ? AND cardId = ?',
    [userId, cardId]
  );
}

/** Insert or update a student's progress for one card. */
function saveCardProgress(userId, cardId, box, dueDate) {
  return pool.execute(
    `INSERT INTO card_progress (userId, cardId, box, dueDate) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE box = VALUES(box), dueDate = VALUES(dueDate)`,
    [userId, cardId, box, dueDate]
  );
}

// =====================================================================
// Student: quiz attempts and progress
// =====================================================================

async function createQuizAttempt(quizId, userId, score) {
  const [result] = await pool.execute(
    'INSERT INTO quiz_attempts (quizId, userId, score) VALUES (?, ?, ?)',
    [quizId, userId, score]
  );
  return result.insertId;
}

/**
 * Flashcard progress per course for ONE student (published decks only).
 * cardsDue counts studied cards whose dueDate is today or earlier.
 */
function getCardProgressByCourse(userId, today, masteredBox, courseCode = null) {
  const params = [today, masteredBox, userId];
  let courseFilter = '';
  if (courseCode) {
    courseFilter = 'AND c.courseCode = ?';
    params.push(courseCode);
  }
  return query(
    `SELECT c.courseCode, c.title, c.department,
            COUNT(*) AS cardsStudied,
            SUM(cp.dueDate <= ?) AS cardsDue,
            SUM(cp.box = ?) AS cardsMastered
     FROM card_progress cp
     JOIN cards ca  ON ca.cardId = cp.cardId
     JOIN decks d   ON d.deckId = ca.deckId AND d.status = 'published'
     JOIN courses c ON c.courseCode = d.courseCode
     WHERE cp.userId = ? ${courseFilter}
     GROUP BY c.courseCode, c.title, c.department
     ORDER BY c.courseCode`,
    params
  );
}

/** Quiz scores per quiz for ONE student: attempts, best, last. */
function getQuizProgress(userId, courseCode = null) {
  const params = [userId, userId];
  let courseFilter = '';
  if (courseCode) {
    courseFilter = 'AND q.courseCode = ?';
    params.push(courseCode);
  }
  return query(
    `SELECT q.quizId, q.title, q.courseCode, c.title AS courseTitle, c.department,
            COUNT(*)     AS attempts,
            MAX(a.score) AS bestScore,
            (SELECT a2.score FROM quiz_attempts a2
             WHERE a2.quizId = q.quizId AND a2.userId = ?
             ORDER BY a2.date DESC, a2.attemptId DESC LIMIT 1) AS lastScore,
            MAX(a.date)  AS lastAttemptAt
     FROM quiz_attempts a
     JOIN quizzes q ON q.quizId = a.quizId
     JOIN courses c ON c.courseCode = q.courseCode
     WHERE a.userId = ? ${courseFilter}
     GROUP BY q.quizId, q.title, q.courseCode, c.title, c.department
     ORDER BY q.courseCode, q.title`,
    params
  );
}

module.exports = {
  // users
  findUserByLoginId,
  findUserById,
  createUser,
  deleteUserByLoginId,
  // courses
  listCourses,
  courseExists,
  // decks and cards
  listDecksByCreator,
  findDeckById,
  findPublishedDeck,
  createDeck,
  updateDeck,
  setDeckStatus,
  deleteDeck,
  listCardsByDeck,
  findCardById,
  findPublishedCard,
  createCard,
  updateCard,
  deleteCard,
  // quizzes and questions
  listQuizzesByCreator,
  findQuizById,
  findPublishedQuiz,
  createQuiz,
  updateQuiz,
  setQuizStatus,
  deleteQuiz,
  listQuestionsByQuiz,
  findQuestionById,
  findQuestionInQuiz,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  // results (anonymous)
  getQuizResultSummary,
  listResultSummariesByCreator,
  // student
  searchPublishedDecks,
  searchPublishedQuizzes,
  listDueCards,
  findCardProgress,
  saveCardProgress,
  createQuizAttempt,
  getCardProgressByCourse,
  getQuizProgress
};
