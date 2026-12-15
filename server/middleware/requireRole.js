// server/middleware/requireRole.js
// Only lets users with the given role through. Use AFTER authenticate.
//
// Example:
//   router.get('/decks', authenticate, requireRole('lecturer'), handler);
//
// 401 if nobody is logged in, 403 Forbidden if the role is wrong.

const { ROLES } = require('../services/validation');

function requireRole(role) {
  if (!ROLES.includes(role)) {
    // Catch programming mistakes such as requireRole('admin') early.
    throw new Error(`requireRole: unknown role "${role}"`);
  }

  return function checkRole(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: 'You must be logged in to do this.' });
    }
    if (req.user.role !== role) {
      return res.status(403).json({ error: `Only ${role}s can do this.` });
    }
    return next();
  };
}

module.exports = requireRole;
