// server/routes/auth.js
// POST /api/auth/register   create a lecturer or student account
// POST /api/auth/login      check login ID + password, return a token
// GET  /api/auth/me         return the logged-in user's details

const express = require('express');
const data = require('../db/dataAccess');
const authService = require('../services/authService');
const { validateRegistration, validateLogin } = require('../services/validation');
const authenticate = require('../middleware/authenticate');

const router = express.Router();

// ---------------------------------------------------------------------
// POST /api/auth/register
// Body: { fullName, loginId, password, role, inviteCode (lecturers only) }
// ---------------------------------------------------------------------
router.post('/register', async (req, res) => {
  const { errors, value } = validateRegistration(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  // Lecturers must know the invite code.
  if (value.role === 'lecturer' && !authService.isValidInviteCode(value.inviteCode)) {
    return res.status(403).json({ error: 'A valid lecturer invite code is required.' });
  }

  const existing = await data.findUserByLoginId(value.loginId);
  if (existing) {
    return res.status(409).json({ error: 'That login ID is already registered.' });
  }

  const passwordHash = await authService.hashPassword(value.password);

  try {
    const user = await data.createUser({
      fullName: value.fullName,
      role: value.role,
      loginId: value.loginId,
      passwordHash
    });
    return res.status(201).json({ user });
  } catch (err) {
    // Two people registered the same login ID at the same moment.
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'That login ID is already registered.' });
    }
    throw err; // passed on to the error handler
  }
});

// ---------------------------------------------------------------------
// POST /api/auth/login
// Body: { loginId, password }
// ---------------------------------------------------------------------
router.post('/login', async (req, res) => {
  const { errors, value } = validateLogin(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  const found = await data.findUserByLoginId(value.loginId);
  const passwordOk = await authService.checkPassword(value.password, found ? found.passwordHash : null);

  if (!found || !passwordOk) {
    // Same message either way, so we do not reveal which login IDs exist.
    return res.status(401).json({ error: 'Invalid login ID or password.' });
  }

  // Build the reply WITHOUT the password hash.
  const user = {
    userId: found.userId,
    fullName: found.fullName,
    role: found.role,
    loginId: found.loginId
  };
  const token = authService.createToken(user);
  return res.json({ token, user });
});

// ---------------------------------------------------------------------
// GET /api/auth/me   (any logged-in user)
// ---------------------------------------------------------------------
router.get('/me', authenticate, async (req, res) => {
  const user = await data.findUserById(req.user.userId);
  if (!user) {
    return res.status(401).json({ error: 'This account no longer exists.' });
  }
  return res.json({ user });
});

module.exports = router;
