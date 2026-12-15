// server/db/dataAccess.js
// Data access module: ALL SQL in the app lives in this file.
//
// Rules:
//   - Always use "?" placeholders (parameterised queries). Never join
//     user input into an SQL string; this prevents SQL injection.
//   - Only functions that need the password hash may select it.

const pool = require('./pool');

// Columns that are safe to send to the browser (no passwordHash).
const PUBLIC_USER_COLUMNS = 'userId, fullName, role, loginId';

// ---------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------

/**
 * Find a user by login ID, INCLUDING the password hash.
 * Only used by the login and register logic; never send the result
 * straight to the client.
 * @returns {Promise<object|null>}
 */
async function findUserByLoginId(loginId) {
  const [rows] = await pool.execute(
    `SELECT ${PUBLIC_USER_COLUMNS}, passwordHash FROM users WHERE loginId = ?`,
    [loginId]
  );
  return rows[0] || null;
}

/**
 * Find a user by ID, WITHOUT the password hash.
 * @returns {Promise<object|null>}
 */
async function findUserById(userId) {
  const [rows] = await pool.execute(
    `SELECT ${PUBLIC_USER_COLUMNS} FROM users WHERE userId = ?`,
    [userId]
  );
  return rows[0] || null;
}

/**
 * Insert a new user and return the safe (public) user object.
 * @param {{fullName: string, role: string, loginId: string, passwordHash: string}} user
 */
async function createUser({ fullName, role, loginId, passwordHash }) {
  const [result] = await pool.execute(
    'INSERT INTO users (fullName, role, loginId, passwordHash) VALUES (?, ?, ?, ?)',
    [fullName, role, loginId, passwordHash]
  );
  return { userId: result.insertId, fullName, role, loginId };
}

/**
 * Delete a user by login ID. Used only by the automated tests to clean up.
 * @returns {Promise<number>} number of rows deleted
 */
async function deleteUserByLoginId(loginId) {
  const [result] = await pool.execute('DELETE FROM users WHERE loginId = ?', [loginId]);
  return result.affectedRows;
}

module.exports = {
  findUserByLoginId,
  findUserById,
  createUser,
  deleteUserByLoginId
};
