// server/services/validation.js
// Small, hand-written input validators (no extra packages).
//
// - "check" functions return an error message string, or null if valid.
// - "validate" functions check a whole request body and return
//   { errors: string[], value: object } where value holds cleaned fields.
// - assertValid() turns a validate result into a 400 error if needed.

const HttpError = require('./httpError');

const ROLES = ['lecturer', 'student'];
const STATUSES = ['draft', 'published'];
const DEPARTMENTS = [
  'Computer Science',
  'Software Engineering',
  'Cyber Security',
  'Information Technology'
];

// Letters, digits and / - _ . (fits staff IDs and BUK registration
// numbers such as CST/20/COM/00001).
const LOGIN_ID_PATTERN = /^[A-Za-z0-9\/\-_.]{3,30}$/;

// Size limits for text fields.
const LIMITS = {
  title: 150,
  cardText: 2000,
  questionText: 1000,
  option: 300,
  explanation: 1000,
  searchText: 100,
  courseCode: 10,
  answers: 200
};

function isString(value) {
  return typeof value === 'string';
}

/** A trimmed string, or '' if the value is not a string. */
function clean(value) {
  return isString(value) ? value.trim() : '';
}

/** Generic "required text between 1 and max characters" check. */
function checkText(value, label, max) {
  if (!isString(value) || value.trim() === '') return `${label} is required.`;
  if (value.trim().length > max) return `${label} must be at most ${max} characters.`;
  return null;
}

/** Throw a 400 error listing every problem, or return the cleaned value. */
function assertValid({ errors, value }) {
  if (errors.length > 0) throw new HttpError(400, errors.join(' '));
  return value;
}

/**
 * Turn a URL parameter such as "12" into a number.
 * Throws 400 if it is not a positive whole number.
 */
function parseId(raw, label = 'ID') {
  const id = Number(raw);
  if (!/^\d+$/.test(String(raw)) || !Number.isSafeInteger(id) || id < 1) {
    throw new HttpError(400, `${label} must be a positive whole number.`);
  }
  return id;
}

// ---------------------------------------------------------------------
// Users (Stage 1)
// ---------------------------------------------------------------------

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

function validateRegistration(body) {
  const data = body || {};
  const errors = [
    checkFullName(data.fullName),
    checkLoginId(data.loginId),
    checkPassword(data.password),
    checkRole(data.role)
  ].filter((message) => message !== null);

  const value = {
    fullName: clean(data.fullName),
    loginId: clean(data.loginId),
    password: data.password, // passwords are never trimmed
    role: data.role,
    inviteCode: isString(data.inviteCode) ? data.inviteCode : ''
  };

  return { errors, value };
}

function validateLogin(body) {
  const data = body || {};
  const errors = [];
  if (!isString(data.loginId) || data.loginId.trim() === '') errors.push('Login ID is required.');
  if (!isString(data.password) || data.password === '') errors.push('Password is required.');

  return {
    errors,
    value: { loginId: clean(data.loginId), password: data.password }
  };
}

// ---------------------------------------------------------------------
// Decks, cards, quizzes and questions (lecturer)
// ---------------------------------------------------------------------

function checkCourseCode(courseCode) {
  return checkText(courseCode, 'Course code', LIMITS.courseCode);
}

function checkStatus(status) {
  if (!STATUSES.includes(status)) return "Status must be 'draft' or 'published'.";
  return null;
}

/** Body for creating or editing a deck or a quiz: { courseCode, title }. */
function validateDeckOrQuiz(body) {
  const data = body || {};
  const errors = [
    checkCourseCode(data.courseCode),
    checkText(data.title, 'Title', LIMITS.title)
  ];
  // "status" is optional when creating; if given it must be valid.
  if (data.status !== undefined) errors.push(checkStatus(data.status));

  return {
    errors: errors.filter((m) => m !== null),
    value: {
      courseCode: clean(data.courseCode).toUpperCase(),
      title: clean(data.title),
      status: data.status === undefined ? 'draft' : data.status
    }
  };
}

/** Body for publishing or unpublishing: { status }. */
function validateStatus(body) {
  const data = body || {};
  const error = checkStatus(data.status);
  return { errors: error ? [error] : [], value: { status: data.status } };
}

/** Body for a flashcard: { front, back }. */
function validateCard(body) {
  const data = body || {};
  const errors = [
    checkText(data.front, 'Front', LIMITS.cardText),
    checkText(data.back, 'Back', LIMITS.cardText)
  ].filter((m) => m !== null);
  return { errors, value: { front: clean(data.front), back: clean(data.back) } };
}

/** Is the value a whole number from 0 to 3 (a valid option index)? */
function isOptionIndex(value) {
  return Number.isInteger(value) && value >= 0 && value <= 3;
}

/** Body for a question: { text, options: [4 strings], correctIndex, explanation? }. */
function validateQuestion(body) {
  const data = body || {};
  const errors = [checkText(data.text, 'Question text', LIMITS.questionText)];

  const optionsOk =
    Array.isArray(data.options) &&
    data.options.length === 4 &&
    data.options.every((o) => isString(o) && o.trim() !== '' && o.trim().length <= LIMITS.option);
  if (!optionsOk) {
    errors.push(`Options must be a list of exactly 4 non-empty texts (each at most ${LIMITS.option} characters).`);
  }

  if (!isOptionIndex(data.correctIndex)) {
    errors.push('Correct index must be a whole number from 0 to 3.');
  }

  // Explanation is optional: missing, null or empty means "no explanation".
  let explanation = null;
  if (data.explanation !== undefined && data.explanation !== null) {
    if (!isString(data.explanation)) {
      errors.push('Explanation must be text.');
    } else if (data.explanation.trim().length > LIMITS.explanation) {
      errors.push(`Explanation must be at most ${LIMITS.explanation} characters.`);
    } else if (data.explanation.trim() !== '') {
      explanation = data.explanation.trim();
    }
  }

  return {
    errors: errors.filter((m) => m !== null),
    value: {
      text: clean(data.text),
      options: optionsOk ? data.options.map((o) => o.trim()) : [],
      correctIndex: data.correctIndex,
      explanation
    }
  };
}

// ---------------------------------------------------------------------
// Student requests
// ---------------------------------------------------------------------

/** Query string for searching: ?department=&courseCode=&q= (all optional). */
function validateSearch(query) {
  const data = query || {};
  const errors = [];
  const value = { department: null, courseCode: null, q: null };

  if (data.department !== undefined && data.department !== '') {
    if (!DEPARTMENTS.includes(data.department)) {
      errors.push(`Department must be one of: ${DEPARTMENTS.join(', ')}.`);
    } else {
      value.department = data.department;
    }
  }
  if (data.courseCode !== undefined && data.courseCode !== '') {
    if (!isString(data.courseCode) || data.courseCode.trim().length > LIMITS.courseCode) {
      errors.push(`Course code must be at most ${LIMITS.courseCode} characters.`);
    } else {
      value.courseCode = data.courseCode.trim();
    }
  }
  if (data.q !== undefined && data.q !== '') {
    if (!isString(data.q) || data.q.trim().length > LIMITS.searchText) {
      errors.push(`Search text must be at most ${LIMITS.searchText} characters.`);
    } else {
      value.q = data.q.trim();
    }
  }
  return { errors, value };
}

/** Body for a flashcard review: { known: true | false }. */
function validateReview(body) {
  const data = body || {};
  const ok = typeof data.known === 'boolean';
  return {
    errors: ok ? [] : ['"known" must be true or false.'],
    value: { known: data.known }
  };
}

/** Body for checking one answer: { selectedIndex: 0-3 }. */
function validateSelectedIndex(body) {
  const data = body || {};
  const ok = isOptionIndex(data.selectedIndex);
  return {
    errors: ok ? [] : ['Selected index must be a whole number from 0 to 3.'],
    value: { selectedIndex: data.selectedIndex }
  };
}

/** Body for submitting a quiz: { answers: [{ questionId, selectedIndex }] }. */
function validateAnswers(body) {
  const data = body || {};
  if (!Array.isArray(data.answers)) {
    return { errors: ['"answers" must be a list.'], value: { answers: [] } };
  }
  if (data.answers.length > LIMITS.answers) {
    return { errors: [`At most ${LIMITS.answers} answers can be sent.`], value: { answers: [] } };
  }
  const allOk = data.answers.every(
    (a) => a !== null && typeof a === 'object' &&
      Number.isInteger(a.questionId) && a.questionId > 0 &&
      isOptionIndex(a.selectedIndex)
  );
  if (!allOk) {
    return {
      errors: ['Each answer needs a questionId (positive whole number) and a selectedIndex from 0 to 3.'],
      value: { answers: [] }
    };
  }
  return {
    errors: [],
    value: { answers: data.answers.map((a) => ({ questionId: a.questionId, selectedIndex: a.selectedIndex })) }
  };
}

module.exports = {
  ROLES,
  STATUSES,
  DEPARTMENTS,
  LIMITS,
  assertValid,
  parseId,
  checkFullName,
  checkLoginId,
  checkPassword,
  checkRole,
  validateRegistration,
  validateLogin,
  validateDeckOrQuiz,
  validateStatus,
  validateCard,
  validateQuestion,
  validateSearch,
  validateReview,
  validateSelectedIndex,
  validateAnswers
};
