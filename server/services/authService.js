// server/services/authService.js
// Password hashing (bcrypt), login tokens (JWT) and the lecturer invite code.

const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

// How much work bcrypt does per hash. 10 is a common, safe default.
const BCRYPT_ROUNDS = 10;

// How long a login token stays valid.
const TOKEN_LIFETIME = '2h';

// A hash used when the login ID does not exist, so a failed login takes
// about the same time whether or not the user exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

/** Turn a plain password into a bcrypt hash. */
function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Check a plain password against a stored hash.
 * Pass null as the hash when the user was not found.
 * @returns {Promise<boolean>}
 */
async function checkPassword(password, passwordHash) {
  const matches = await bcrypt.compare(password, passwordHash || DUMMY_HASH);
  return Boolean(passwordHash) && matches;
}

/** Create a signed login token holding the user's ID and role. */
function createToken(user) {
  return jwt.sign(
    { userId: user.userId, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: TOKEN_LIFETIME }
  );
}

/**
 * Verify a login token. Throws an error if it is invalid or expired.
 * @returns {{ userId: number, role: string }}
 */
function verifyToken(token) {
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  return { userId: payload.userId, role: payload.role };
}

/**
 * Compare the code a person typed with LECTURER_INVITE_CODE.
 * Both values are hashed first so they have the same length, then compared
 * with timingSafeEqual so the time taken does not reveal the code.
 */
function isValidInviteCode(code) {
  if (typeof code !== 'string' || code === '') return false;
  const given = crypto.createHash('sha256').update(code).digest();
  const expected = crypto.createHash('sha256').update(process.env.LECTURER_INVITE_CODE).digest();
  return crypto.timingSafeEqual(given, expected);
}

module.exports = {
  hashPassword,
  checkPassword,
  createToken,
  verifyToken,
  isValidInviteCode
};
