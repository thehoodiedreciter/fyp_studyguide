// server/middleware/errorHandler.js
// notFound:     replies 404 for API paths that do not exist.
// errorHandler: one place that turns any error into a JSON reply
//               of the form { "error": "message" }.

const HttpError = require('../services/httpError');

function notFound(req, res) {
  res.status(404).json({ error: 'API route not found.' });
}

// Express recognises an error handler by its four parameters.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Errors we threw on purpose, e.g. throw new HttpError(404, 'Deck not found.')
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }

  // The request body was not valid JSON (thrown by express.json()).
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }

  // The request body was larger than the allowed limit.
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' });
  }

  // Anything else is unexpected: log details on the server only and
  // send a generic message, so internal details never reach the client.
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong on the server.' });
}

module.exports = { notFound, errorHandler };
