// tests/api.stage2.test.js
// API tests for Stage 2: lecturer content management, ownership, publishing,
// anonymous results, and the student study / quiz / progress features.
//
// Needs MySQL running, a filled-in .env, and schema.sql + seed.sql loaded.
// Creates its own TEST- users and content and deletes them afterwards.
// Tests run in order and build on each other.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { startServer } = require('./helpers');
const pool = require('../server/db/pool');
const data = require('../server/db/dataAccess');
const leitner = require('../server/services/leitnerService');

const suffix = Date.now().toString(36);
const PASSWORD = 'TestPass123';
const IDS = {
  lecturerA: `TEST-LA-${suffix}`,
  lecturerB: `TEST-LB-${suffix}`,
  student: `TEST-S1-${suffix}`,
  student2: `TEST-S2-${suffix}`
};
const DECK_TITLE = `Stage2 Test Deck ${suffix}`;
const QUIZ_TITLE = `Stage2 Test Quiz ${suffix}`;

let server;
let request;
const token = {};
const ids = {}; // deckId, cardIds, quizId, questionIds ...

/** Register a user and log in, returning the token. */
async function registerAndLogin(loginId, role) {
  const body = { fullName: `Test ${role}`, loginId, password: PASSWORD, role };
  if (role === 'lecturer') body.inviteCode = process.env.LECTURER_INVITE_CODE;
  const reg = await request('POST', '/api/auth/register', { body });
  assert.equal(reg.status, 201, `register ${loginId}: ${reg.raw}`);
  const login = await request('POST', '/api/auth/login', { body: { loginId, password: PASSWORD } });
  assert.equal(login.status, 200);
  return login.body.token;
}

before(async () => {
  ({ server, request } = await startServer());
  token.lecturerA = await registerAndLogin(IDS.lecturerA, 'lecturer');
  token.lecturerB = await registerAndLogin(IDS.lecturerB, 'lecturer');
  token.student = await registerAndLogin(IDS.student, 'student');
  token.student2 = await registerAndLogin(IDS.student2, 'student');
});

after(async () => {
  for (const loginId of Object.values(IDS)) await data.deleteUserByLoginId(loginId);
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

// ---------------------------------------------------------------------
// Roles and courses
// ---------------------------------------------------------------------

test('a student is refused on lecturer routes (403)', async () => {
  const create = await request('POST', '/api/lecturer/decks', {
    token: token.student,
    body: { courseCode: 'CSC 201', title: 'Not allowed' }
  });
  assert.equal(create.status, 403);
  assert.ok(create.body.error);

  const results = await request('GET', '/api/lecturer/results', { token: token.student });
  assert.equal(results.status, 403);
});

test('a lecturer is refused on student routes (403); no token gives 401', async () => {
  assert.equal((await request('GET', '/api/student/decks', { token: token.lecturerA })).status, 403);
  assert.equal((await request('GET', '/api/student/decks')).status, 401);
  assert.equal((await request('GET', '/api/lecturer/decks')).status, 401);
});

test('courses are listed by department', async () => {
  const all = await request('GET', '/api/courses', { token: token.student });
  assert.equal(all.status, 200);
  assert.deepEqual(
    all.body.departments.map((d) => d.department),
    ['Computer Science', 'Software Engineering', 'Cyber Security', 'Information Technology']
  );
  const cs = all.body.departments[0].courses.map((c) => c.courseCode);
  assert.ok(cs.includes('CSC 201'));

  const one = await request('GET', '/api/courses?department=Cyber%20Security', { token: token.lecturerA });
  assert.equal(one.status, 200);
  assert.equal(one.body.departments.length, 1);

  const bad = await request('GET', '/api/courses?department=Medicine', { token: token.student });
  assert.equal(bad.status, 400);
});

// ---------------------------------------------------------------------
// Lecturer: decks and cards
// ---------------------------------------------------------------------

test('creating a deck validates input and the course', async () => {
  const invalid = await request('POST', '/api/lecturer/decks', { token: token.lecturerA, body: { title: '' } });
  assert.equal(invalid.status, 400);

  const unknown = await request('POST', '/api/lecturer/decks', {
    token: token.lecturerA,
    body: { courseCode: 'XYZ 999', title: DECK_TITLE }
  });
  assert.equal(unknown.status, 400);

  const publishedAtOnce = await request('POST', '/api/lecturer/decks', {
    token: token.lecturerA,
    body: { courseCode: 'CSC 201', title: DECK_TITLE, status: 'published' }
  });
  assert.equal(publishedAtOnce.status, 409);
});

test('a lecturer creates a draft deck and cannot publish it while empty', async () => {
  const res = await request('POST', '/api/lecturer/decks', {
    token: token.lecturerA,
    body: { courseCode: 'csc 201', title: DECK_TITLE } // course code is normalised
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.deck.status, 'draft');
  assert.equal(res.body.deck.courseCode, 'CSC 201');
  assert.equal(res.body.deck.cardCount, 0);
  ids.deckId = res.body.deck.deckId;

  const publish = await request('PATCH', `/api/lecturer/decks/${ids.deckId}/status`, {
    token: token.lecturerA,
    body: { status: 'published' }
  });
  assert.equal(publish.status, 409);
});

test('a lecturer adds and edits cards', async () => {
  const bad = await request('POST', `/api/lecturer/decks/${ids.deckId}/cards`, {
    token: token.lecturerA,
    body: { front: 'Only a front' }
  });
  assert.equal(bad.status, 400);

  const c1 = await request('POST', `/api/lecturer/decks/${ids.deckId}/cards`, {
    token: token.lecturerA,
    body: { front: 'Front 1', back: 'Back 1' }
  });
  const c2 = await request('POST', `/api/lecturer/decks/${ids.deckId}/cards`, {
    token: token.lecturerA,
    body: { front: 'Front 2', back: 'Back 2' }
  });
  assert.equal(c1.status, 201);
  assert.equal(c2.status, 201);
  ids.cardIds = [c1.body.card.cardId, c2.body.card.cardId];

  const edit = await request('PUT', `/api/lecturer/cards/${ids.cardIds[0]}`, {
    token: token.lecturerA,
    body: { front: 'Front 1 (edited)', back: 'Back 1' }
  });
  assert.equal(edit.status, 200);
  assert.equal(edit.body.card.front, 'Front 1 (edited)');

  const deck = await request('GET', `/api/lecturer/decks/${ids.deckId}`, { token: token.lecturerA });
  assert.equal(deck.status, 200);
  assert.equal(deck.body.cards.length, 2);
});

test('another lecturer cannot view, change or delete the deck (403); missing items give 404', async () => {
  const t = token.lecturerB;
  assert.equal((await request('GET', `/api/lecturer/decks/${ids.deckId}`, { token: t })).status, 403);
  assert.equal((await request('PUT', `/api/lecturer/decks/${ids.deckId}`, {
    token: t, body: { courseCode: 'CSC 201', title: 'Hijack' }
  })).status, 403);
  assert.equal((await request('PATCH', `/api/lecturer/decks/${ids.deckId}/status`, {
    token: t, body: { status: 'published' }
  })).status, 403);
  assert.equal((await request('DELETE', `/api/lecturer/decks/${ids.deckId}`, { token: t })).status, 403);
  assert.equal((await request('POST', `/api/lecturer/decks/${ids.deckId}/cards`, {
    token: t, body: { front: 'x', back: 'y' }
  })).status, 403);
  assert.equal((await request('PUT', `/api/lecturer/cards/${ids.cardIds[0]}`, {
    token: t, body: { front: 'x', back: 'y' }
  })).status, 403);
  assert.equal((await request('DELETE', `/api/lecturer/cards/${ids.cardIds[0]}`, { token: t })).status, 403);

  assert.equal((await request('GET', '/api/lecturer/decks/99999999', { token: t })).status, 404);
  assert.equal((await request('GET', '/api/lecturer/decks/abc', { token: t })).status, 400);

  // Lecturer B's own list does not include A's deck.
  const list = await request('GET', '/api/lecturer/decks', { token: t });
  assert.ok(!list.body.decks.some((d) => d.deckId === ids.deckId));
});

test('students cannot see a draft deck', async () => {
  const search = await request('GET', `/api/student/decks?q=${encodeURIComponent(DECK_TITLE)}`, { token: token.student });
  assert.equal(search.status, 200);
  assert.equal(search.body.decks.length, 0);

  const due = await request('GET', `/api/student/decks/${ids.deckId}/due`, { token: token.student });
  assert.equal(due.status, 404);
});

test('after publishing, students can find the deck by department, course code and title', async () => {
  const publish = await request('PATCH', `/api/lecturer/decks/${ids.deckId}/status`, {
    token: token.lecturerA,
    body: { status: 'published' }
  });
  assert.equal(publish.status, 200);
  assert.equal(publish.body.deck.status, 'published');

  const q = encodeURIComponent(DECK_TITLE);
  const found = await request('GET', `/api/student/decks?department=Computer%20Science&courseCode=CSC%202&q=${q}`, {
    token: token.student
  });
  assert.equal(found.status, 200);
  assert.equal(found.body.decks.length, 1);
  assert.equal(found.body.decks[0].cardCount, 2);

  const otherDept = await request('GET', `/api/student/decks?department=Cyber%20Security&q=${q}`, { token: token.student });
  assert.equal(otherDept.body.decks.length, 0);

  const badDept = await request('GET', '/api/student/decks?department=Law', { token: token.student });
  assert.equal(badDept.status, 400);
});

// ---------------------------------------------------------------------
// Student: Leitner study
// ---------------------------------------------------------------------

test('new cards are due immediately in Box 1', async () => {
  const due = await request('GET', `/api/student/decks/${ids.deckId}/due`, { token: token.student });
  assert.equal(due.status, 200);
  assert.equal(due.body.cards.length, 2);
  assert.ok(due.body.cards.every((c) => c.box === 1 && c.isNew === true));
});

test('reviews apply the Leitner rules', async () => {
  const today = leitner.today();

  const bad = await request('POST', `/api/student/cards/${ids.cardIds[0]}/review`, {
    token: token.student, body: { known: 'yes' }
  });
  assert.equal(bad.status, 400);

  const known = await request('POST', `/api/student/cards/${ids.cardIds[0]}/review`, {
    token: token.student, body: { known: true }
  });
  assert.equal(known.status, 200);
  assert.equal(known.body.box, 2);
  assert.equal(known.body.dueDate, leitner.addDays(today, 2));
  assert.equal(known.body.mastered, false);

  const notKnown = await request('POST', `/api/student/cards/${ids.cardIds[1]}/review`, {
    token: token.student, body: { known: false }
  });
  assert.equal(notKnown.status, 200);
  assert.equal(notKnown.body.box, 1);
  assert.equal(notKnown.body.dueDate, leitner.addDays(today, 1));

  // Reviewing again before the due date is refused.
  const early = await request('POST', `/api/student/cards/${ids.cardIds[0]}/review`, {
    token: token.student, body: { known: true }
  });
  assert.equal(early.status, 409);

  // Nothing is due any more today.
  const due = await request('GET', `/api/student/decks/${ids.deckId}/due`, { token: token.student });
  assert.equal(due.body.cards.length, 0);

  // Another student still sees both cards as new.
  const due2 = await request('GET', `/api/student/decks/${ids.deckId}/due`, { token: token.student2 });
  assert.equal(due2.body.cards.length, 2);
});

// ---------------------------------------------------------------------
// Lecturer: quizzes and questions
// ---------------------------------------------------------------------

test('a lecturer creates a quiz and questions with validation', async () => {
  const quiz = await request('POST', '/api/lecturer/quizzes', {
    token: token.lecturerA,
    body: { courseCode: 'CSC 201', title: QUIZ_TITLE }
  });
  assert.equal(quiz.status, 201);
  assert.equal(quiz.body.quiz.status, 'draft');
  ids.quizId = quiz.body.quiz.quizId;

  const emptyPublish = await request('PATCH', `/api/lecturer/quizzes/${ids.quizId}/status`, {
    token: token.lecturerA, body: { status: 'published' }
  });
  assert.equal(emptyPublish.status, 409);

  const threeOptions = await request('POST', `/api/lecturer/quizzes/${ids.quizId}/questions`, {
    token: token.lecturerA,
    body: { text: 'Q?', options: ['a', 'b', 'c'], correctIndex: 0 }
  });
  assert.equal(threeOptions.status, 400);

  const badIndex = await request('POST', `/api/lecturer/quizzes/${ids.quizId}/questions`, {
    token: token.lecturerA,
    body: { text: 'Q?', options: ['a', 'b', 'c', 'd'], correctIndex: 4 }
  });
  assert.equal(badIndex.status, 400);

  const questions = [
    { text: 'Q1?', options: ['a', 'b', 'c', 'd'], correctIndex: 1, explanation: 'Because b.' },
    { text: 'Q2?', options: ['a', 'b', 'c', 'd'], correctIndex: 2 },
    { text: 'Q3?', options: ['a', 'b', 'c', 'd'], correctIndex: 3, explanation: 'Because d.' }
  ];
  ids.questionIds = [];
  for (const body of questions) {
    const res = await request('POST', `/api/lecturer/quizzes/${ids.quizId}/questions`, { token: token.lecturerA, body });
    assert.equal(res.status, 201);
    ids.questionIds.push(res.body.question.questionId);
  }

  const edit = await request('PUT', `/api/lecturer/questions/${ids.questionIds[1]}`, {
    token: token.lecturerA,
    body: { text: 'Q2 (edited)?', options: ['w', 'x', 'y', 'z'], correctIndex: 2, explanation: 'Because y.' }
  });
  assert.equal(edit.status, 200);

  const view = await request('GET', `/api/lecturer/quizzes/${ids.quizId}`, { token: token.lecturerA });
  assert.equal(view.status, 200);
  assert.equal(view.body.questions.length, 3);
  assert.deepEqual(view.body.questions[1].options, ['w', 'x', 'y', 'z']);
  assert.equal(view.body.questions[1].correctIndex, 2);

  // Another lecturer cannot touch it.
  assert.equal((await request('PUT', `/api/lecturer/questions/${ids.questionIds[0]}`, {
    token: token.lecturerB, body: questions[0]
  })).status, 403);
  assert.equal((await request('GET', `/api/lecturer/quizzes/${ids.quizId}/results`, { token: token.lecturerB })).status, 403);

  // Draft quiz is invisible to students.
  assert.equal((await request('GET', `/api/student/quizzes/${ids.quizId}`, { token: token.student })).status, 404);

  const publish = await request('PATCH', `/api/lecturer/quizzes/${ids.quizId}/status`, {
    token: token.lecturerA, body: { status: 'published' }
  });
  assert.equal(publish.status, 200);
});

// ---------------------------------------------------------------------
// Student: taking a quiz
// ---------------------------------------------------------------------

test('students find the published quiz and get questions without answers', async () => {
  const search = await request('GET', `/api/student/quizzes?courseCode=CSC%20201&q=${encodeURIComponent(QUIZ_TITLE)}`, {
    token: token.student
  });
  assert.equal(search.body.quizzes.length, 1);
  assert.equal(search.body.quizzes[0].questionCount, 3);

  const res = await request('GET', `/api/student/quizzes/${ids.quizId}`, { token: token.student });
  assert.equal(res.status, 200);
  assert.equal(res.body.questions.length, 3);
  assert.ok(!res.raw.includes('correctIndex'), 'answers must not be sent');
  assert.ok(!res.raw.includes('explanation'), 'explanations must not be sent before answering');
  assert.deepEqual(Object.keys(res.body.questions[0]).sort(), ['options', 'questionId', 'text']);
});

test('checking one answer gives instant feedback', async () => {
  const [q1, q2] = ids.questionIds;
  const right = await request('POST', `/api/student/quizzes/${ids.quizId}/questions/${q1}/check`, {
    token: token.student, body: { selectedIndex: 1 }
  });
  assert.equal(right.status, 200);
  assert.equal(right.body.correct, true);
  assert.equal(right.body.correctIndex, 1);
  assert.equal(right.body.explanation, 'Because b.');

  const wrong = await request('POST', `/api/student/quizzes/${ids.quizId}/questions/${q2}/check`, {
    token: token.student, body: { selectedIndex: 0 }
  });
  assert.equal(wrong.body.correct, false);
  assert.equal(wrong.body.correctIndex, 2);

  const bad = await request('POST', `/api/student/quizzes/${ids.quizId}/questions/${q1}/check`, {
    token: token.student, body: { selectedIndex: 7 }
  });
  assert.equal(bad.status, 400);

  const notInQuiz = await request('POST', `/api/student/quizzes/${ids.quizId}/questions/99999999/check`, {
    token: token.student, body: { selectedIndex: 0 }
  });
  assert.equal(notInQuiz.status, 404);
});

test('submitting a quiz recomputes the score on the server and stores the attempt', async () => {
  const [q1, q2, q3] = ids.questionIds;

  const unknown = await request('POST', `/api/student/quizzes/${ids.quizId}/submit`, {
    token: token.student, body: { answers: [{ questionId: 99999999, selectedIndex: 0 }] }
  });
  assert.equal(unknown.status, 400);

  const badShape = await request('POST', `/api/student/quizzes/${ids.quizId}/submit`, {
    token: token.student, body: { answers: 'all correct' }
  });
  assert.equal(badShape.status, 400);

  // Two right, one wrong; a faked "score" field must be ignored.
  const res = await request('POST', `/api/student/quizzes/${ids.quizId}/submit`, {
    token: token.student,
    body: {
      score: 100,
      answers: [
        { questionId: q1, selectedIndex: 1 },
        { questionId: q2, selectedIndex: 2 },
        { questionId: q3, selectedIndex: 0 }
      ]
    }
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.score, 66.67);
  assert.equal(res.body.correctCount, 2);
  assert.equal(res.body.totalQuestions, 3);
  assert.ok(res.body.attemptId > 0);

  // Second student: only one answer sent -> unanswered count as wrong -> 33.33
  const res2 = await request('POST', `/api/student/quizzes/${ids.quizId}/submit`, {
    token: token.student2,
    body: { answers: [{ questionId: q1, selectedIndex: 1 }] }
  });
  assert.equal(res2.status, 201);
  assert.equal(res2.body.score, 33.33);
});

// ---------------------------------------------------------------------
// Lecturer results (anonymous) and student progress (own data only)
// ---------------------------------------------------------------------

test('lecturer results are anonymous summaries', async () => {
  const one = await request('GET', `/api/lecturer/quizzes/${ids.quizId}/results`, { token: token.lecturerA });
  assert.equal(one.status, 200);
  assert.equal(one.body.result.attempts, 2);
  assert.equal(one.body.result.averageScore, 50);
  assert.equal(one.body.result.highestScore, 66.67);
  assert.equal(one.body.result.lowestScore, 33.33);

  const all = await request('GET', '/api/lecturer/results', { token: token.lecturerA });
  assert.equal(all.status, 200);
  assert.ok(all.body.results.some((r) => r.quizId === ids.quizId));

  for (const res of [one, all]) {
    assert.ok(!res.raw.includes('userId'), 'no student IDs');
    assert.ok(!res.raw.includes('fullName'), 'no student names');
    assert.ok(!res.raw.includes(IDS.student), 'no student login IDs');
  }
});

test('student progress shows only the logged-in student\'s own data', async () => {
  const res = await request('GET', '/api/student/progress?courseCode=CSC%20201', { token: token.student });
  assert.equal(res.status, 200);
  assert.equal(res.body.courses.length, 1);
  const course = res.body.courses[0];
  assert.equal(course.courseCode, 'CSC 201');
  assert.equal(course.cardsStudied, 2);
  assert.equal(course.cardsDue, 0);
  assert.equal(course.cardsMastered, 0);
  const quiz = course.quizzes.find((q) => q.quizId === ids.quizId);
  assert.equal(quiz.attempts, 1);
  assert.equal(quiz.bestScore, 66.67);
  assert.equal(quiz.lastScore, 66.67);

  // Student 2 never reviewed cards and scored 33.33.
  const res2 = await request('GET', '/api/student/progress', { token: token.student2 });
  const course2 = res2.body.courses.find((c) => c.courseCode === 'CSC 201');
  assert.equal(course2.cardsStudied, 0);
  assert.equal(course2.quizzes.find((q) => q.quizId === ids.quizId).bestScore, 33.33);
});

// ---------------------------------------------------------------------
// Unpublish and delete rules
// ---------------------------------------------------------------------

test('unpublishing hides a quiz from students; results stay for the lecturer', async () => {
  const res = await request('PATCH', `/api/lecturer/quizzes/${ids.quizId}/status`, {
    token: token.lecturerA, body: { status: 'draft' }
  });
  assert.equal(res.status, 200);
  assert.equal((await request('GET', `/api/student/quizzes/${ids.quizId}`, { token: token.student })).status, 404);
  const results = await request('GET', `/api/lecturer/quizzes/${ids.quizId}/results`, { token: token.lecturerA });
  assert.equal(results.body.result.attempts, 2);
});

test('the last card of a published deck cannot be deleted', async () => {
  const first = await request('DELETE', `/api/lecturer/cards/${ids.cardIds[1]}`, { token: token.lecturerA });
  assert.equal(first.status, 200);

  const last = await request('DELETE', `/api/lecturer/cards/${ids.cardIds[0]}`, { token: token.lecturerA });
  assert.equal(last.status, 409);

  await request('PATCH', `/api/lecturer/decks/${ids.deckId}/status`, { token: token.lecturerA, body: { status: 'draft' } });
  const afterUnpublish = await request('DELETE', `/api/lecturer/cards/${ids.cardIds[0]}`, { token: token.lecturerA });
  assert.equal(afterUnpublish.status, 200);
});

test('a lecturer deletes their own deck and quiz', async () => {
  assert.equal((await request('DELETE', `/api/lecturer/decks/${ids.deckId}`, { token: token.lecturerA })).status, 200);
  assert.equal((await request('GET', `/api/lecturer/decks/${ids.deckId}`, { token: token.lecturerA })).status, 404);

  assert.equal((await request('DELETE', `/api/lecturer/quizzes/${ids.quizId}`, { token: token.lecturerA })).status, 200);
  assert.equal((await request('GET', `/api/lecturer/quizzes/${ids.quizId}`, { token: token.lecturerA })).status, 404);
});
