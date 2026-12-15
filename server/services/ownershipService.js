// server/services/ownershipService.js
// Loads an item for a lecturer and checks that they created it.
//   - 404 if the item does not exist
//   - 403 if another lecturer created it
// Cards and questions belong to whoever created their deck or quiz.

const data = require('../db/dataAccess');
const HttpError = require('./httpError');

function checkOwner(item, userId, label) {
  if (!item) throw new HttpError(404, `${label} not found.`);
  if (item.createdBy !== userId) {
    throw new HttpError(403, `You can only change ${label.toLowerCase()}s you created.`);
  }
  return item;
}

async function loadOwnDeck(deckId, userId) {
  return checkOwner(await data.findDeckById(deckId), userId, 'Deck');
}

async function loadOwnCard(cardId, userId) {
  return checkOwner(await data.findCardById(cardId), userId, 'Card');
}

async function loadOwnQuiz(quizId, userId) {
  return checkOwner(await data.findQuizById(quizId), userId, 'Quiz');
}

async function loadOwnQuestion(questionId, userId) {
  return checkOwner(await data.findQuestionById(questionId), userId, 'Question');
}

/** Throw 400 if the course code is not in the courses table. */
async function assertCourseExists(courseCode) {
  if (!(await data.courseExists(courseCode))) {
    throw new HttpError(400, `Unknown course: ${courseCode}.`);
  }
}

module.exports = { loadOwnDeck, loadOwnCard, loadOwnQuiz, loadOwnQuestion, assertCourseExists };
