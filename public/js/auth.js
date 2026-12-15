import {
  getToken,
  getCurrentUser,
  setSession,
  clearSession,
  isLoggedIn,
  redirectToDashboard,
  apiRequest,
  showMessage
} from './api.js';

function getHomePage() {
  return 'index.html';
}

async function login(loginId, password) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { loginId, password },
    auth: false
  });
  setSession(data.token, data.user);
  return data.user;
}

async function register(payload) {
  await apiRequest('/api/auth/register', {
    method: 'POST',
    body: payload,
    auth: false
  });
  return login(payload.loginId, payload.password);
}

function logout() {
  clearSession();
  window.location.replace(getHomePage());
}

function requireGuest() {
  if (isLoggedIn()) {
    const user = getCurrentUser();
    redirectToDashboard(user.role);
    return false;
  }
  return true;
}

async function requireRole(expectedRole) {
  const token = getToken();
  const user = getCurrentUser();
  if (!token || !user) {
    clearSession();
    window.location.replace(getHomePage());
    return null;
  }

  if (user.role !== expectedRole) {
    redirectToDashboard(user.role);
    return null;
  }

  // Confirm token is still valid and refresh stored user details.
  try {
    const data = await apiRequest('/api/auth/me', { method: 'GET', auth: true });
    if (!data || !data.user || data.user.role !== expectedRole) {
      clearSession();
      window.location.replace(getHomePage());
      return null;
    }
    sessionStorage.setItem('buk_user', JSON.stringify(data.user));
    return data.user;
  } catch (err) {
    if (err && (err.status === 401 || err.status === 403)) {
      clearSession();
      window.location.replace(getHomePage());
      return null;
    }
    // For network/server errors, keep local session and let page show an error.
    return user;
  }
}

function mountUserBadge() {
  const badge = document.getElementById('user-badge');
  const user = getCurrentUser();
  if (badge && user) {
    badge.textContent = `${user.fullName} (${user.role})`;
  }
}

function mountLogoutButton() {
  const button = document.getElementById('logout-btn');
  if (button) {
    button.addEventListener('click', logout);
  }
}

function setupProtectedPage(expectedRole) {
  mountLogoutButton();
  return requireRole(expectedRole).then((user) => {
    if (user) {
      mountUserBadge();
    }
    return user;
  });
}

function showPageError(message) {
  const box = document.getElementById('page-message');
  if (box) {
    showMessage(box, message, 'error');
  }
}

export {
  login,
  register,
  logout,
  requireGuest,
  requireRole,
  mountUserBadge,
  mountLogoutButton,
  setupProtectedPage,
  showPageError
};
