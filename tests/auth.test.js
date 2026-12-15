// tests/auth.test.js
// API tests for registration, login and role checks.
// Needs MySQL running, a filled-in .env, and schema.sql + seed.sql loaded.
// Run with: npm test
//
// Test accounts use loginIds starting with "TEST-" and are deleted afterwards.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const app = require('../server/app');
const pool = require('../server/db/pool');
const data = require('../server/db/dataAccess');

// Unique suffix so repeated test runs never clash.
const suffix = Date.now().toString(36);
const STUDENT_ID = `TEST-STU-${suffix}`;
const LECTURER_ID = `TEST-LEC-${suffix}`;
const PASSWORD = 'TestPass123';

let server;
let baseUrl;

// Small helper: send a JSON request and return { status, body }.
async function request(method, path, { body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(baseUrl + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, raw: text };
}

// Every reply is checked: a password hash must never be sent.
function assertNoHash(response) {
  assert.ok(!response.raw.includes('passwordHash'), 'response must not contain passwordHash');
  assert.ok(!/\$2[aby]\$/.test(response.raw), 'response must not contain a bcrypt hash');
}

before(async () => {
  server = app.listen(0); // port 0 = any free port
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await data.deleteUserByLoginId(STUDENT_ID);
  await data.deleteUserByLoginId(LECTURER_ID);
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('register: a student can register (201)', async () => {
  const res = await request('POST', '/api/auth/register', {
    body: { fullName: 'Test Student', loginId: STUDENT_ID, password: PASSWORD, role: 'student' }
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.loginId, STUDENT_ID);
  assert.equal(res.body.user.role, 'student');
  assertNoHash(res);
});

test('register: invalid input is rejected (400)', async () => {
  const res = await request('POST', '/api/auth/register', {
    body: { fullName: 'X', loginId: 'a b', password: 'short', role: 'admin' }
  });
  assert.equal(res.status, 400);
});

test('register: malformed JSON is rejected (400)', async () => {
  const res = await fetch(baseUrl + '/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{not json'
  });
  assert.equal(res.status, 400);
});

test('register: duplicate login ID is rejected (409)', async () => {
  const res = await request('POST', '/api/auth/register', {
    body: { fullName: 'Someone Else', loginId: STUDENT_ID, password: PASSWORD, role: 'student' }
  });
  assert.equal(res.status, 409);
});

test('register: lecturer without the right invite code is refused (403)', async () => {
  const missing = await request('POST', '/api/auth/register', {
    body: { fullName: 'Test Lecturer', loginId: LECTURER_ID, password: PASSWORD, role: 'lecturer' }
  });
  assert.equal(missing.status, 403);

  const wrong = await request('POST', '/api/auth/register', {
    body: { fullName: 'Test Lecturer', loginId: LECTURER_ID, password: PASSWORD, role: 'lecturer', inviteCode: 'wrong-code' }
  });
  assert.equal(wrong.status, 403);
});

test('register: lecturer with the right invite code succeeds (201)', async () => {
  const res = await request('POST', '/api/auth/register', {
    body: {
      fullName: 'Test Lecturer',
      loginId: LECTURER_ID,
      password: PASSWORD,
      role: 'lecturer',
      inviteCode: process.env.LECTURER_INVITE_CODE
    }
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, 'lecturer');
  assertNoHash(res);
});

test('login: wrong password or unknown user gives 401 with the same message', async () => {
  const wrongPassword = await request('POST', '/api/auth/login', {
    body: { loginId: STUDENT_ID, password: 'WrongPass999' }
  });
  const unknownUser = await request('POST', '/api/auth/login', {
    body: { loginId: 'TEST-NOBODY-XYZ', password: PASSWORD }
  });
  assert.equal(wrongPassword.status, 401);
  assert.equal(unknownUser.status, 401);
  assert.equal(wrongPassword.body.error, unknownUser.body.error);
});

test('login: missing fields give 400', async () => {
  const res = await request('POST', '/api/auth/login', { body: {} });
  assert.equal(res.status, 400);
});

test('roles: /me, student refused on lecturer route (403), lecturer allowed (200)', async () => {
  const studentLogin = await request('POST', '/api/auth/login', {
    body: { loginId: STUDENT_ID, password: PASSWORD }
  });
  assert.equal(studentLogin.status, 200);
  assert.ok(studentLogin.body.token);
  assertNoHash(studentLogin);

  const lecturerLogin = await request('POST', '/api/auth/login', {
    body: { loginId: LECTURER_ID, password: PASSWORD }
  });
  assert.equal(lecturerLogin.status, 200);

  const me = await request('GET', '/api/auth/me', { token: studentLogin.body.token });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.loginId, STUDENT_ID);
  assertNoHash(me);

  const studentPing = await request('GET', '/api/lecturer/ping', { token: studentLogin.body.token });
  assert.equal(studentPing.status, 403);

  const lecturerPing = await request('GET', '/api/lecturer/ping', { token: lecturerLogin.body.token });
  assert.equal(lecturerPing.status, 200);
});

test('auth: missing or invalid token gives 401', async () => {
  const noToken = await request('GET', '/api/auth/me');
  assert.equal(noToken.status, 401);

  const badToken = await request('GET', '/api/lecturer/ping', { token: 'not.a.real.token' });
  assert.equal(badToken.status, 401);
});

test('unknown API route gives 404 JSON', async () => {
  const res = await request('GET', '/api/does-not-exist');
  assert.equal(res.status, 404);
  assert.ok(res.body.error);
});

test('seed: demo lecturer and demo student can log in with Demo@1234', async () => {
  const lecturer = await request('POST', '/api/auth/login', {
    body: { loginId: 'LEC-DEMO-001', password: 'Demo@1234' }
  });
  assert.equal(lecturer.status, 200, 'run database/seed.sql before the tests');
  assert.equal(lecturer.body.user.role, 'lecturer');

  const student = await request('POST', '/api/auth/login', {
    body: { loginId: 'CST/20/COM/00001', password: 'Demo@1234' }
  });
  assert.equal(student.status, 200);
  assert.equal(student.body.user.role, 'student');
});
