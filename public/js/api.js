const TOKEN_KEY = 'buk_token';
const USER_KEY = 'buk_user';

function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

function getCurrentUser() {
  const raw = sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function setSession(token, user) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

function isLoggedIn() {
  return Boolean(getToken() && getCurrentUser());
}

function dashboardForRole(role) {
  return role === 'lecturer' ? 'lecturer-dashboard.html' : 'student-dashboard.html';
}

function redirectToDashboard(role) {
  window.location.replace(dashboardForRole(role));
}

async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    auth = true
  } = options;

  const headers = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    const err = new Error('Could not connect to the server. Check that it is running and try again.');
    err.status = 0;
    throw err;
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => '');
    data = text ? { error: text } : null;
  }

  if (!response.ok) {
    const err = new Error((data && data.error) || `Request failed (${response.status}).`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

function escapeSelectorValue(value) {
  if (window.CSS && typeof window.CSS.escape === 'function') {
    return window.CSS.escape(value);
  }
  return String(value).replace(/["\\]/g, '\\$&');
}

function setText(element, value) {
  element.textContent = value == null ? '' : String(value);
}

function clearElement(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

function showMessage(element, text, type = 'info') {
  clearElement(element);
  element.className = `message message-${type}`;
  if (!text) {
    element.className = 'message';
    element.hidden = true;
    return;
  }
  element.hidden = false;
  element.append(document.createTextNode(text));
}

function clearMessage(element) {
  showMessage(element, '', 'info');
}

function setBusy(button, busy, busyText = 'Please wait...') {
  if (!button) return;
  if (busy) {
    if (!button.dataset.originalText) {
      button.dataset.originalText = button.textContent;
    }
    button.disabled = true;
    button.textContent = busyText;
  } else {
    button.disabled = false;
    if (button.dataset.originalText) {
      button.textContent = button.dataset.originalText;
    }
  }
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

function formatScore(value) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return `${num % 1 === 0 ? num.toFixed(0) : num.toFixed(2)}%`;
}

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function createStatusParagraph(text, className = 'muted') {
  const p = document.createElement('p');
  p.className = className;
  p.textContent = text;
  return p;
}

function showLoading(container, text = 'Loading...') {
  clearElement(container);
  container.append(createStatusParagraph(text, 'muted loading-state'));
}

function showEmpty(container, text) {
  clearElement(container);
  const box = document.createElement('div');
  box.className = 'empty-state';
  const p = document.createElement('p');
  p.textContent = text;
  box.append(p);
  container.append(box);
}

function showError(container, text, retryLabel, onRetry) {
  clearElement(container);
  const box = document.createElement('div');
  box.className = 'message message-error';
  box.setAttribute('role', 'alert');
  const p = document.createElement('p');
  p.textContent = text;
  box.append(p);
  if (retryLabel && typeof onRetry === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary btn-small';
    btn.textContent = retryLabel;
    btn.addEventListener('click', onRetry);
    box.append(btn);
  }
  container.append(box);
}

function makeLink(text, href, className = 'btn btn-secondary btn-small') {
  const a = document.createElement('a');
  a.className = className;
  a.href = href;
  a.textContent = text;
  return a;
}

function makeButton(text, className = 'btn btn-secondary btn-small') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.textContent = text;
  return btn;
}

function cloneTemplate(templateId) {
  const template = document.getElementById(templateId);
  if (!(template instanceof HTMLTemplateElement)) {
    throw new Error(`Missing template: ${templateId}`);
  }
  return template.content.firstElementChild.cloneNode(true);
}

function setFieldError(form, fieldName, message) {
  const target = form.querySelector(`[data-error-for="${escapeSelectorValue(fieldName)}"]`);
  if (target) {
    target.textContent = message || '';
  }
}

function clearFieldErrors(form) {
  form.querySelectorAll('[data-error-for]').forEach((el) => {
    el.textContent = '';
  });
}

function getFormValue(form, name) {
  const field = form.elements.namedItem(name);
  if (!field) return '';
  return String(field.value || '').trim();
}

export {
  TOKEN_KEY,
  USER_KEY,
  getToken,
  getCurrentUser,
  setSession,
  clearSession,
  isLoggedIn,
  dashboardForRole,
  redirectToDashboard,
  apiRequest,
  setText,
  clearElement,
  showMessage,
  clearMessage,
  setBusy,
  formatDateTime,
  formatScore,
  getQueryParam,
  showLoading,
  showEmpty,
  showError,
  makeLink,
  makeButton,
  cloneTemplate,
  setFieldError,
  clearFieldErrors,
  getFormValue
};
