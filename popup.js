// Popup script: coordinates UI and messaging

const sendBtn = document.getElementById('send-btn');
const spinner = document.getElementById('spinner');
const btnLabel = document.getElementById('btn-label');
const statusMsg = document.getElementById('status-message');
const articleTitleEl = document.getElementById('article-title-text');
const articleSiteEl = document.getElementById('article-site-text');
const articlePreview = document.getElementById('article-preview');
const noEmailWarning = document.getElementById('no-email-warning');
const kindleEmailRow = document.getElementById('kindle-email-row');
const kindleEmailDisplay = document.getElementById('kindle-email-display');

let articleData = null;

// ── Init ───────────────────────────────────────────────────────────────────────

async function init() {
  document.getElementById('open-options').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });
  document.getElementById('open-options-inline').addEventListener('click', e => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });

  sendBtn.addEventListener('click', onSendClick);

  // Load Kindle email
  const { kindleEmail } = await chrome.storage.sync.get('kindleEmail');
  if (!kindleEmail) {
    noEmailWarning.style.display = 'flex';
    kindleEmailRow.style.display = 'none';
    sendBtn.disabled = true;
    return;
  }

  kindleEmailRow.style.display = 'flex';
  kindleEmailDisplay.textContent = kindleEmail;
  noEmailWarning.style.display = 'none';

  // Inject content scripts into the active tab, then extract article
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await injectContentScripts(tab.id);
    articleData = await extractArticleFromTab(tab.id);

    articleTitleEl.textContent = articleData.title;
    articleSiteEl.textContent = articleData.siteName || new URL(articleData.url).hostname;
    articlePreview.style.display = 'block';
    sendBtn.disabled = false;
  } catch (err) {
    showError('Could not read page content: ' + err.message);
    sendBtn.disabled = true;
  }
}

// ── Actions ────────────────────────────────────────────────────────────────────

async function onSendClick() {
  if (!articleData) return;
  setLoading(true);
  clearStatus();

  try {
    const response = await sendMessageToBackground({ action: 'sendToKindle', data: articleData });
    if (!response.success) throw new Error(response.error || 'Unknown error');
    showSuccess('✓ Sent! Check your Kindle in a few minutes.');
  } catch (err) {
    showError(err.message || 'Something went wrong.');
  } finally {
    setLoading(false);
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────────

async function injectContentScripts(tabId) {
  // Inject Readability first (it defines a global), then content.js
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['lib/Readability.js'],
  });
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['content.js'],
  });
}

function extractArticleFromTab(tabId) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, { action: 'extractContent' }, response => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (!response) {
        reject(new Error('No response from content script. Try refreshing the page.'));
        return;
      }
      if (!response.success) {
        reject(new Error(response.error || 'Content extraction failed.'));
        return;
      }
      resolve(response.data);
    });
  });
}

function sendMessageToBackground(msg) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(msg, response => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(response);
      }
    });
  });
}

function setLoading(loading) {
  sendBtn.disabled = loading;
  spinner.style.display = loading ? 'block' : 'none';
  btnLabel.textContent = loading ? 'Sending…' : 'Send to Kindle';
}

function showSuccess(msg) {
  statusMsg.textContent = msg;
  statusMsg.className = 'status-message success';
}

function showError(msg) {
  statusMsg.textContent = msg;
  statusMsg.className = 'status-message error';
}

function clearStatus() {
  statusMsg.textContent = '';
  statusMsg.className = 'status-message';
}

init();
