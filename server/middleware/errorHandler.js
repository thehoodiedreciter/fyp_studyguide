// server/middleware/errorHandler.js
// notFound:     replies 404 for API paths that do not exist.
// errorHandler: one place that turns any error into a JSON reply.

function notFound(req, res) {
  res.status(404).json({ error: 'API route not found.' });
}

// Express recognises an error handler by its four parameters.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // The request body was not valid JSON (thrown by express.json()).
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }

  // Anything else is unexpected: log details on the server only and
  // send a generic message, so internal details never reach the client.
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong on the server.' });
}

module.exports = { notFound, errorHandler };
