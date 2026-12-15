// server/services/leitnerService.js
// Leitner spaced-review rules. These are pure functions (no database),
// so they are easy to test.
//
// Rules (from the project brief):
//   - Boxes 1 to 5. A new card starts in Box 1 and is due immediately.
//   - Known     -> move up one box (maximum Box 5).
//   - Not known -> back to Box 1.
//   - dueDate = today + the interval of the new box.
//   - A card in Box 5 counts as mastered.
//
// Dates are plain 'YYYY-MM-DD' strings (the same format MySQL DATE uses).

const { BOX_INTERVALS, FIRST_BOX, MASTERED_BOX } = require('../config/leitner');

/** Add a leading zero: 7 -> '07'. */
function pad(number) {
  return String(number).padStart(2, '0');
}

/**
 * Today's date on the server, as 'YYYY-MM-DD'.
 * @param {Date} [now] pass a date in tests; defaults to the current time
 */
function today(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Add whole days to a 'YYYY-MM-DD' date.
 * Works in UTC so daylight-saving changes can never skip or repeat a day.
 */
function addDays(dateString, days) {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** The box a card moves to after a review. */
function nextBox(currentBox, known) {
  if (!known) return FIRST_BOX;
  return Math.min(currentBox + 1, MASTERED_BOX);
}

/**
 * Apply one review to a card.
 * @param {number|null} currentBox the card's box, or null for a new card
 * @param {boolean} known did the student know the answer?
 * @param {string} todayString 'YYYY-MM-DD'
 * @returns {{ box: number, dueDate: string }}
 */
function applyReview(currentBox, known, todayString) {
  const startBox = currentBox || FIRST_BOX; // new cards start in Box 1
  const box = nextBox(startBox, known);
  const dueDate = addDays(todayString, BOX_INTERVALS[box]);
  return { box, dueDate };
}

/** Is the card due on the given day? New cards (no due date) are due now. */
function isDue(dueDate, todayString) {
  return !dueDate || dueDate <= todayString; // 'YYYY-MM-DD' strings sort like dates
}

/** A card in the top box counts as mastered. */
function isMastered(box) {
  return box === MASTERED_BOX;
}

module.exports = { today, addDays, nextBox, applyReview, isDue, isMastered };
