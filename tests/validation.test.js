// tests/validation.test.js
// Unit tests for the input validators. No database or server needed.
// Run with: npm test

const { test } = require('node:test');
const assert = require('node:assert/strict');
const v = require('../server/services/validation');

test('full name: accepts normal names and rejects too short or missing', () => {
  assert.equal(v.checkFullName('Aisha Bello'), null);
  assert.notEqual(v.checkFullName('A'), null);
  assert.notEqual(v.checkFullName('   '), null);
  assert.notEqual(v.checkFullName(undefined), null);
  assert.notEqual(v.checkFullName('x'.repeat(101)), null);
});

test('login ID: accepts staff IDs and registration numbers', () => {
  assert.equal(v.checkLoginId('LEC-DEMO-001'), null);
  assert.equal(v.checkLoginId('CST/20/COM/00001'), null);
  assert.equal(v.checkLoginId('staff.123_a'), null);
});

test('login ID: rejects bad characters, wrong length and non-strings', () => {
  assert.notEqual(v.checkLoginId('ab'), null);
  assert.notEqual(v.checkLoginId('has space'), null);
  assert.notEqual(v.checkLoginId("x' OR 1=1 --"), null);
  assert.notEqual(v.checkLoginId('x'.repeat(31)), null);
  assert.notEqual(v.checkLoginId(12345), null);
});

test('password: 8 to 72 bytes', () => {
  assert.equal(v.checkPassword('Demo@1234'), null);
  assert.notEqual(v.checkPassword('short'), null);
  assert.notEqual(v.checkPassword('x'.repeat(73)), null);
  assert.notEqual(v.checkPassword(undefined), null);
});

test('role: only lecturer or student', () => {
  assert.equal(v.checkRole('lecturer'), null);
  assert.equal(v.checkRole('student'), null);
  assert.notEqual(v.checkRole('admin'), null);
  assert.notEqual(v.checkRole(undefined), null);
});

test('validateRegistration trims fields and collects every error', () => {
  const ok = v.validateRegistration({
    fullName: '  Aisha Bello ',
    loginId: ' CST/20/COM/00002 ',
    password: 'Secret123',
    role: 'student'
  });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.value.fullName, 'Aisha Bello');
  assert.equal(ok.value.loginId, 'CST/20/COM/00002');

  const bad = v.validateRegistration({});
  assert.equal(bad.errors.length, 4);
});

test('validateLogin requires both fields', () => {
  assert.deepEqual(v.validateLogin({ loginId: 'abc', password: 'x' }).errors, []);
  assert.equal(v.validateLogin({}).errors.length, 2);
  assert.equal(v.validateLogin(null).errors.length, 2);
});
