// server/services/httpError.js
// An Error that also carries an HTTP status code.
// Routes can simply:   throw new HttpError(404, 'Deck not found.');
// and the error handler replies with that status and { error: message }.

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

module.exports = HttpError;
