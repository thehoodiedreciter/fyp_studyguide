// server/services/validation.js
// Small, hand-written input validators (no extra packages).
// Each "check" function returns an error message string, or null if the
// value is valid.

const ROLES = ['lecturer', 'student'];

// Letters, digits and / - _ . (fits staff IDs and BUK registration
// numbers such as CST/20/COM/00001).
const LOGIN_ID_PATTERN = /^[A-Za-z0-9\/\-_.]{3,30}$/;

function isString(value) {
  return typeof value === 'string';
}

function checkFullName(fullName) {
  if (!isString(fullName)) return 'Full name is required.';
  const trimmed = fullName.trim();
  if (trimmed.length < 2 || trimmed.length > 100) {
    return 'Full name must be between 2 and 100 characters.';
  }
  return null;
}

function checkLoginId(loginId) {
  if (!isString(loginId)) return 'Login ID is required.';
  if (!LOGIN_ID_PATTERN.test(loginId.trim())) {
    return 'Login ID must be 3 to 30 characters using only letters, numbers, / - _ or .';
  }
  return null;
}

function checkPassword(password) {
  if (!isString(password)) return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  // bcrypt only uses the first 72 bytes of a password, so reject longer ones.
  if (Buffer.byteLength(password, 'utf8') > 72) {
    return 'Password must be at most 72 bytes long.';
  }
  return null;
}

function checkRole(role) {
  if (!ROLES.includes(role)) return "Role must be 'lecturer' or 'student'.";
  return null;
}

/**
 * Validate a registration request body.
 * @returns {{ errors: string[], value: object }} value holds cleaned fields
 */
function validateRegistration(body) {
  const data = body || {};
  const errors = [
    checkFullName(data.fullName),
    checkLoginId(data.loginId),
    checkPassword(data.password),
    checkRole(data.role)
  ].filter((message) => message !== null);

  const value = {
    fullName: isString(data.fullName) ? data.fullName.trim() : '',
    loginId: isString(data.loginId) ? data.loginId.trim() : '',
    password: data.password, // passwords are never trimmed
    role: data.role,
    inviteCode: isString(data.inviteCode) ? data.inviteCode : ''
  };

  return { errors, value };
}

/**
 * Validate a login request body. Only checks that both fields are present;
 * whether they are correct is decided by the database lookup.
 * @returns {{ errors: string[], value: object }}
 */
function validateLogin(body) {
  const data = body || {};
  const errors = [];
  if (!isString(data.loginId) || data.loginId.trim() === '') errors.push('Login ID is required.');
  if (!isString(data.password) || data.password === '') errors.push('Password is required.');

  return {
    errors,
    value: {
      loginId: isString(data.loginId) ? data.loginId.trim() : '',
      password: data.password
    }
  };
}

module.exports = {
  ROLES,
  checkFullName,
  checkLoginId,
  checkPassword,
  checkRole,
  validateRegistration,
  validateLogin
};
