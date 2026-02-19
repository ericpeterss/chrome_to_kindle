// Options page script

const kindleEmailInput = document.getElementById('kindle-email');
const saveEmailBtn = document.getElementById('save-email-btn');
const emailSavedFeedback = document.getElementById('email-saved');
const emailError = document.getElementById('email-error');

const accountConnected = document.getElementById('account-connected');
const accountDisconnected = document.getElementById('account-disconnected');
const accountAvatar = document.getElementById('account-avatar');
const accountEmailDisplay = document.getElementById('account-email-display');
const connectBtn = document.getElementById('connect-btn');
const disconnectBtn = document.getElementById('disconnect-btn');
const authError = document.getElementById('auth-error');

// ── Init ───────────────────────────────────────────────────────────────────────

async function init() {
  // Load saved Kindle email
  const { kindleEmail } = await chrome.storage.sync.get('kindleEmail');
  if (kindleEmail) {
    kindleEmailInput.value = kindleEmail;
  }

  // Check if Google account is connected (token cached)
  await refreshAccountStatus();

  saveEmailBtn.addEventListener('click', onSaveEmail);
  connectBtn.addEventListener('click', onConnect);
  disconnectBtn.addEventListener('click', onDisconnect);
}

// ── Email ──────────────────────────────────────────────────────────────────────

async function onSaveEmail() {
  const email = kindleEmailInput.value.trim();
  emailError.style.display = 'none';

  if (!email) {
    showEmailError('Please enter a Kindle email address.');
    return;
  }
  if (!isValidEmail(email)) {
    showEmailError('Please enter a valid email address (e.g. yourname@kindle.com).');
    return;
  }

  await chrome.storage.sync.set({ kindleEmail: email });

  // Flash "Saved" feedback
  emailSavedFeedback.classList.add('visible');
  setTimeout(() => emailSavedFeedback.classList.remove('visible'), 2500);
}

function showEmailError(msg) {
  emailError.textContent = msg;
  emailError.style.display = 'block';
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ── Google Account ─────────────────────────────────────────────────────────────

async function onConnect() {
  authError.style.display = 'none';
  connectBtn.disabled = true;
  connectBtn.textContent = 'Connecting…';

  try {
    const token = await getAuthToken(true);
    const userInfo = await fetchUserInfo(token);
    await chrome.storage.sync.set({ gmailAccount: userInfo.email });
    await refreshAccountStatus();
  } catch (err) {
    authError.textContent = err.message;
    authError.style.display = 'block';
  } finally {
    connectBtn.disabled = false;
    connectBtn.textContent = 'Connect Google Account';
  }
}

async function onDisconnect() {
  disconnectBtn.disabled = true;
  disconnectBtn.textContent = 'Disconnecting…';

  try {
    // Remove cached token
    const token = await getAuthToken(false).catch(() => null);
    if (token) {
      await new Promise(resolve => chrome.identity.removeCachedAuthToken({ token }, resolve));
    }
    await chrome.storage.sync.remove('gmailAccount');
    await refreshAccountStatus();
  } finally {
    disconnectBtn.disabled = false;
    disconnectBtn.textContent = 'Disconnect Account';
  }
}

async function refreshAccountStatus() {
  const { gmailAccount } = await chrome.storage.sync.get('gmailAccount');

  if (gmailAccount) {
    accountEmailDisplay.textContent = gmailAccount;
    accountAvatar.textContent = gmailAccount[0].toUpperCase();
    accountConnected.style.display = 'block';
    accountDisconnected.style.display = 'none';
  } else {
    accountConnected.style.display = 'none';
    accountDisconnected.style.display = 'block';
  }
}

function getAuthToken(interactive) {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive }, token => {
      if (chrome.runtime.lastError) {
        reject(new Error('OAuth error: ' + chrome.runtime.lastError.message));
      } else if (!token) {
        reject(new Error('No token received.'));
      } else {
        resolve(token);
      }
    });
  });
}

async function fetchUserInfo(token) {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: 'Bearer ' + token },
  });
  if (!res.ok) throw new Error('Failed to fetch user info from Google.');
  return res.json(); // { email, name, picture, ... }
}

init();
