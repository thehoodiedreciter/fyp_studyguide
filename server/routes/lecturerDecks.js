// server/routes/lecturerDecks.js
// Lecturer: flashcard decks and cards (FR3, FR4, FR5).
// Mounted under /api/lecturer by routes/lecturer.js, which already checks
// that the user is a logged-in lecturer.
//
// GET    /decks                     my decks
// POST   /decks                     create a deck (always starts as draft)
// GET    /decks/:deckId             one of my decks with its cards
// PUT    /decks/:deckId             edit course and title
// PATCH  /decks/:deckId/status      publish or unpublish
// DELETE /decks/:deckId             delete a deck and its cards
// POST   /decks/:deckId/cards       add a card
// PUT    /cards/:cardId             edit a card
// DELETE /cards/:cardId             delete a card

const express = require('express');
const data = require('../db/dataAccess');
const HttpError = require('../services/httpError');
const v = require('../services/validation');
const own = require('../services/ownershipService');

const router = express.Router();

// ---------------------------------------------------------------------
// Decks
// ---------------------------------------------------------------------

router.get('/decks', async (req, res) => {
  const decks = await data.listDecksByCreator(req.user.userId);
  res.json({ decks });
});

router.post('/decks', async (req, res) => {
  const value = v.assertValid(v.validateDeckOrQuiz(req.body));
  if (value.status === 'published') {
    throw new HttpError(409, 'A new deck has no cards yet. Save it as a draft, add cards, then publish it.');
  }
  await own.assertCourseExists(value.courseCode);

  const deckId = await data.createDeck({
    courseCode: value.courseCode,
    title: value.title,
    status: 'draft',
    createdBy: req.user.userId
  });
  res.status(201).json({ deck: await data.findDeckById(deckId) });
});

router.get('/decks/:deckId', async (req, res) => {
  const deckId = v.parseId(req.params.deckId, 'Deck ID');
  const deck = await own.loadOwnDeck(deckId, req.user.userId);
  const cards = await data.listCardsByDeck(deckId);
  res.json({ deck, cards });
});

router.put('/decks/:deckId', async (req, res) => {
  const deckId = v.parseId(req.params.deckId, 'Deck ID');
  const value = v.assertValid(v.validateDeckOrQuiz(req.body));
  await own.loadOwnDeck(deckId, req.user.userId);
  await own.assertCourseExists(value.courseCode);

  await data.updateDeck(deckId, { courseCode: value.courseCode, title: value.title });
  res.json({ deck: await data.findDeckById(deckId) });
});

router.patch('/decks/:deckId/status', async (req, res) => {
  const deckId = v.parseId(req.params.deckId, 'Deck ID');
  const { status } = v.assertValid(v.validateStatus(req.body));
  const deck = await own.loadOwnDeck(deckId, req.user.userId);

  if (status === 'published' && deck.cardCount === 0) {
    throw new HttpError(409, 'Add at least one card before publishing this deck.');
  }
  await data.setDeckStatus(deckId, status);
  res.json({ deck: await data.findDeckById(deckId) });
});

router.delete('/decks/:deckId', async (req, res) => {
  const deckId = v.parseId(req.params.deckId, 'Deck ID');
  await own.loadOwnDeck(deckId, req.user.userId);
  await data.deleteDeck(deckId);
  res.json({ message: 'Deck deleted.', deckId });
});

// ---------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------

router.post('/decks/:deckId/cards', async (req, res) => {
  const deckId = v.parseId(req.params.deckId, 'Deck ID');
  const value = v.assertValid(v.validateCard(req.body));
  await own.loadOwnDeck(deckId, req.user.userId);

  const card = await data.createCard(deckId, value);
  res.status(201).json({ card });
});

router.put('/cards/:cardId', async (req, res) => {
  const cardId = v.parseId(req.params.cardId, 'Card ID');
  const value = v.assertValid(v.validateCard(req.body));
  const card = await own.loadOwnCard(cardId, req.user.userId);

  await data.updateCard(cardId, value);
  res.json({ card: { cardId, deckId: card.deckId, front: value.front, back: value.back } });
});

router.delete('/cards/:cardId', async (req, res) => {
  const cardId = v.parseId(req.params.cardId, 'Card ID');
  const card = await own.loadOwnCard(cardId, req.user.userId);

  // Students must never see an empty published deck.
  if (card.deckStatus === 'published') {
    const deck = await data.findDeckById(card.deckId);
    if (deck.cardCount <= 1) {
      throw new HttpError(409, 'This is the last card of a published deck. Unpublish the deck first, or add another card.');
    }
  }
  await data.deleteCard(cardId);
  res.json({ message: 'Card deleted.', cardId });
});

module.exports = router;
