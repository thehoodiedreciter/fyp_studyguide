// server/routes/studentStudy.js
// Student: Leitner flashcard study (FR10).
//
// GET  /decks/:deckId/due       cards due today in a published deck
// POST /cards/:cardId/review    { known: true | false } -> new box and due date

const express = require('express');
const data = require('../db/dataAccess');
const HttpError = require('../services/httpError');
const v = require('../services/validation');
const leitner = require('../services/leitnerService');
const { FIRST_BOX } = require('../config/leitner');

const router = express.Router();

router.get('/decks/:deckId/due', async (req, res) => {
  const deckId = v.parseId(req.params.deckId, 'Deck ID');
  const deck = await data.findPublishedDeck(deckId);
  if (!deck) throw new HttpError(404, 'Deck not found.');

  const today = leitner.today();
  const cards = await data.listDueCards(req.user.userId, deckId, today, FIRST_BOX);

  res.json({
    deck: {
      deckId: deck.deckId,
      title: deck.title,
      courseCode: deck.courseCode,
      courseTitle: deck.courseTitle,
      department: deck.department,
      cardCount: deck.cardCount
    },
    today,
    cards: cards.map((card) => ({
      cardId: card.cardId,
      front: card.front,
      back: card.back,
      box: card.box,
      isNew: card.dueDate === null
    }))
  });
});

router.post('/cards/:cardId/review', async (req, res) => {
  const cardId = v.parseId(req.params.cardId, 'Card ID');
  const { known } = v.assertValid(v.validateReview(req.body));

  const card = await data.findPublishedCard(cardId);
  if (!card) throw new HttpError(404, 'Card not found.');

  const today = leitner.today();
  const progress = await data.findCardProgress(req.user.userId, cardId);

  // Only due cards can be reviewed, so boxes cannot be pushed up early.
  if (progress && !leitner.isDue(progress.dueDate, today)) {
    throw new HttpError(409, `This card is not due until ${progress.dueDate}.`);
  }

  const { box, dueDate } = leitner.applyReview(progress ? progress.box : null, known, today);
  await data.saveCardProgress(req.user.userId, cardId, box, dueDate);

  res.json({ cardId, known, box, dueDate, mastered: leitner.isMastered(box) });
});

module.exports = router;
