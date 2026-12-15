// server/config/leitner.js
// The ONE place where the Leitner spaced-review settings live.
// Change the numbers here and the whole app follows.

// Days until a card is due again after it lands in each box.
const BOX_INTERVALS = {
  1: 1,
  2: 2,
  3: 4,
  4: 7,
  5: 14
};

// A new card starts in this box and is due immediately.
const FIRST_BOX = 1;

// The highest box. A card in this box counts as mastered.
const MASTERED_BOX = 5;

module.exports = { BOX_INTERVALS, FIRST_BOX, MASTERED_BOX };
