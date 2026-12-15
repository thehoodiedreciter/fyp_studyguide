import { login, register, requireGuest } from './auth.js';
import { showMessage, clearMessage, setBusy, setFieldError, clearFieldErrors, getFormValue } from './api.js';

function selectedRole(form) {
  const checked = form.querySelector('input[name="role"]:checked');
  return checked ? checked.value : '';
}

function showRoleFields(form) {
  const role = selectedRole(form);
  const inviteField = document.getElementById('invite-code-field');
  const hint = document.getElementById('login-id-hint');
  const isLecturer = role === 'lecturer';
  inviteField.hidden = !isLecturer;
  hint.textContent = isLecturer
    ? 'Lecturers: use your staff ID (for example LEC-DEMO-001).'
    : 'Students: use your registration number (for example CST/20/COM/00001).';
}

function validateLoginForm(form) {
  clearFieldErrors(form);
  let ok = true;
  const loginId = getFormValue(form, 'loginId');
  const password = form.elements.namedItem('password').value || '';

  if (!loginId) {
    setFieldError(form, 'loginId', 'Enter your login ID.');
    ok = false;
  }
  if (!password) {
    setFieldError(form, 'password', 'Enter your password.');
    ok = false;
  }
  return { ok, loginId, password };
}

function validateRegisterForm(form) {
  clearFieldErrors(form);
  let ok = true;
  const fullName = getFormValue(form, 'fullName');
  const role = selectedRole(form);
  const loginId = getFormValue(form, 'loginId');
  const password = form.elements.namedItem('password').value || '';
  const inviteCode = getFormValue(form, 'inviteCode');

  if (fullName.length < 2) {
    setFieldError(form, 'fullName', 'Enter your full name (at least 2 characters).');
    ok = false;
  }
  if (role !== 'student' && role !== 'lecturer') {
    setFieldError(form, 'role', 'Choose student or lecturer.');
    ok = false;
  }
  if (loginId.length < 3) {
    setFieldError(form, 'loginId', 'Enter a login ID (at least 3 characters).');
    ok = false;
  }
  if (password.length < 8) {
    setFieldError(form, 'password', 'Password must be at least 8 characters.');
    ok = false;
  }
  if (role === 'lecturer' && !inviteCode) {
    setFieldError(form, 'inviteCode', 'Enter the lecturer invite code.');
    ok = false;
  }

  return { ok, fullName, role, loginId, password, inviteCode };
}

function setupLogin() {
  const form = document.getElementById('login-form');
  const button = document.getElementById('login-submit');
  const pageMessage = document.getElementById('page-message');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearMessage(pageMessage);
    const { ok, loginId, password } = validateLoginForm(form);
    if (!ok) return;

    setBusy(button, true, 'Signing in...');
    try {
      const user = await login(loginId, password);
      window.location.replace(user.role === 'lecturer' ? 'lecturer-dashboard.html' : 'student-dashboard.html');
    } catch (err) {
      showMessage(pageMessage, err.message || 'Could not sign in.', 'error');
    } finally {
      setBusy(button, false);
    }
  });
}

function setupRegister() {
  const form = document.getElementById('register-form');
  const button = document.getElementById('register-submit');
  const pageMessage = document.getElementById('page-message');

  form.querySelectorAll('input[name="role"]').forEach((input) => {
    input.addEventListener('change', () => showRoleFields(form));
  });
  showRoleFields(form);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearMessage(pageMessage);
    const { ok, ...payload } = validateRegisterForm(form);
    if (!ok) return;
    if (payload.role !== 'lecturer') {
      delete payload.inviteCode;
    }

    setBusy(button, true, 'Creating account...');
    try {
      const user = await register(payload);
      window.location.replace(user.role === 'lecturer' ? 'lecturer-dashboard.html' : 'student-dashboard.html');
    } catch (err) {
      showMessage(pageMessage, err.message || 'Could not create the account.', 'error');
    } finally {
      setBusy(button, false);
    }
  });
}

function init() {
  if (!requireGuest()) return;
  setupLogin();
  setupRegister();
}

init();
