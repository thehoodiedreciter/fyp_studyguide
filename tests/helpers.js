// tests/helpers.js
// Shared helpers for the API tests (not a test file itself).

const app = require('../server/app');

/**
 * Start the app on a free port.
 * @returns {Promise<{ server, baseUrl, request }>}
 */
async function startServer() {
  const server = app.listen(0); // port 0 = any free port
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  /** Send a JSON request and return { status, body, raw }. */
  async function request(method, path, { body, token } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(baseUrl + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const raw = await res.text();
    return { status: res.status, body: raw ? JSON.parse(raw) : null, raw };
  }

  return { server, baseUrl, request };
}

module.exports = { startServer };
