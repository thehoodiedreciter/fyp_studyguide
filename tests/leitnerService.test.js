// tests/leitnerService.test.js
// Unit tests for the Leitner rules: box moves and due dates.
// No database needed. Run with: npm test

const { test } = require('node:test');
const assert = require('node:assert/strict');
const leitner = require('../server/services/leitnerService');
const config = require('../server/config/leitner');

const TODAY = '2026-12-15';

test('config matches the project rules (intervals 1, 2, 4, 7, 14; boxes 1 to 5)', () => {
  assert.deepEqual(config.BOX_INTERVALS, { 1: 1, 2: 2, 3: 4, 4: 7, 5: 14 });
  assert.equal(config.FIRST_BOX, 1);
  assert.equal(config.MASTERED_BOX, 5);
});

test('known moves a card up one box, up to a maximum of Box 5', () => {
  assert.equal(leitner.nextBox(1, true), 2);
  assert.equal(leitner.nextBox(2, true), 3);
  assert.equal(leitner.nextBox(3, true), 4);
  assert.equal(leitner.nextBox(4, true), 5);
  assert.equal(leitner.nextBox(5, true), 5);
});

test('not known returns a card to Box 1 from any box', () => {
  for (const box of [1, 2, 3, 4, 5]) {
    assert.equal(leitner.nextBox(box, false), 1, `from box ${box}`);
  }
});

test('dueDate = today + interval of the new box', () => {
  assert.deepEqual(leitner.applyReview(1, true, TODAY), { box: 2, dueDate: '2026-12-17' }); // +2
  assert.deepEqual(leitner.applyReview(2, true, TODAY), { box: 3, dueDate: '2026-12-19' }); // +4
  assert.deepEqual(leitner.applyReview(3, true, TODAY), { box: 4, dueDate: '2026-12-22' }); // +7
  assert.deepEqual(leitner.applyReview(4, true, TODAY), { box: 5, dueDate: '2026-12-29' }); // +14
  assert.deepEqual(leitner.applyReview(5, true, TODAY), { box: 5, dueDate: '2026-12-29' }); // stays, +14
  assert.deepEqual(leitner.applyReview(4, false, TODAY), { box: 1, dueDate: '2026-12-16' }); // +1
});

test('a new card (no box yet) starts in Box 1', () => {
  assert.deepEqual(leitner.applyReview(null, true, TODAY), { box: 2, dueDate: '2026-12-17' });
  assert.deepEqual(leitner.applyReview(null, false, TODAY), { box: 1, dueDate: '2026-12-16' });
});

test('addDays rolls over months, years and leap days', () => {
  assert.equal(leitner.addDays('2026-01-31', 1), '2026-02-01');
  assert.equal(leitner.addDays('2026-12-25', 14), '2027-01-08');
  assert.equal(leitner.addDays('2028-02-28', 1), '2028-02-29'); // leap year
  assert.equal(leitner.addDays('2027-02-28', 1), '2027-03-01'); // not a leap year
  assert.equal(leitner.addDays('2026-03-28', 2), '2026-03-30'); // across a DST change in many countries
});

test('today() formats the local date as YYYY-MM-DD', () => {
  assert.equal(leitner.today(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(leitner.today(new Date(2026, 11, 15, 0, 0)), '2026-12-15');
  assert.match(leitner.today(), /^\d{4}-\d{2}-\d{2}$/);
});

test('isDue: new cards and cards due today or earlier are due', () => {
  assert.equal(leitner.isDue(null, TODAY), true);
  assert.equal(leitner.isDue('2026-12-14', TODAY), true);
  assert.equal(leitner.isDue('2026-12-15', TODAY), true);
  assert.equal(leitner.isDue('2026-12-16', TODAY), false);
});

test('only Box 5 counts as mastered', () => {
  assert.equal(leitner.isMastered(5), true);
  for (const box of [1, 2, 3, 4]) assert.equal(leitner.isMastered(box), false);
});
