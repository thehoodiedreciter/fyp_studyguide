// server/middleware/authenticate.js
// Checks the "Authorization: Bearer <token>" header on protected routes.
// If the token is valid, the user's { userId, role } is stored on req.user.
// Otherwise the request is stopped with 401 Unauthorized.

const { verifyToken } = require('../services/authService');

function authenticate(req, res, next) {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'You must be logged in to do this.' });
  }

  try {
    req.user = verifyToken(token);
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Your session is invalid or has expired. Please log in again.' });
  }
}

module.exports = authenticate;
