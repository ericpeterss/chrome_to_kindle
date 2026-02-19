// Gmail API helper — runs in service worker context via importScripts
// No import/export; functions are globals used by background.js

const GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

/**
 * Send an EPUB file to a Kindle email via Gmail API.
 * @param {Object} opts
 * @param {string}     opts.to        - Kindle email address
 * @param {string}     opts.subject   - Email subject (article title)
 * @param {Uint8Array} opts.epubBytes - Raw EPUB bytes
 * @param {string}     opts.filename  - Attachment filename
 */
async function sendViaGmail({ to, subject, epubBytes, filename }) {
  const token = await gmailGetAuthToken();
  const rawBase64Url = buildMimeMessage({ to, subject, epubBytes, filename });
  await gmailSendMessage(token, rawBase64Url);
}

// ── OAuth ─────────────────────────────────────────────────────────────────────

function gmailGetAuthToken() {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive: true }, token => {
      if (chrome.runtime.lastError) {
        reject(new Error('OAuth failed: ' + chrome.runtime.lastError.message));
      } else if (!token) {
        reject(new Error('No OAuth token received. Did you authorize Gmail access?'));
      } else {
        resolve(token);
      }
    });
  });
}

// ── MIME construction ─────────────────────────────────────────────────────────

function buildMimeMessage({ to, subject, epubBytes, filename }) {
  const boundary = 'SaveToKindleBoundary_' + Date.now();
  const epubBase64 = uint8ArrayToBase64(epubBytes);
  // Split base64 into 76-char lines per RFC 2045
  const epubLines = epubBase64.match(/.{1,76}/g).join('\r\n');

  const rawEmail = [
    `To: ${to}`,
    `Subject: ${mimeEncodeHeader(subject)}`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    ``,
    `--${boundary}`,
    `Content-Type: text/plain; charset="UTF-8"`,
    ``,
    `Sent by the Save to Kindle Chrome Extension.`,
    `Article: ${subject}`,
    ``,
    `--${boundary}`,
    `Content-Type: application/epub+zip`,
    `Content-Transfer-Encoding: base64`,
    `Content-Disposition: attachment; filename="${filename}"`,
    ``,
    epubLines,
    ``,
    `--${boundary}--`,
  ].join('\r\n');

  return base64UrlEncode(rawEmail);
}

async function gmailSendMessage(token, rawBase64Url) {
  const response = await fetch(GMAIL_SEND_URL, {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: rawBase64Url }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    if (response.status === 401) {
      // Clear stale token so next attempt re-authenticates
      await new Promise(resolve => chrome.identity.removeCachedAuthToken({ token }, resolve));
      throw new Error('Gmail authentication expired. Please try again to re-authorize.');
    }
    throw new Error(`Gmail API error ${response.status}: ${errBody}`);
  }
}

// ── Encoding helpers ──────────────────────────────────────────────────────────

function uint8ArrayToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64UrlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function mimeEncodeHeader(str) {
  // RFC 2047 encoded-word for non-ASCII subject lines
  if (!/[^\x20-\x7E]/.test(str)) return str;
  return `=?UTF-8?B?${btoa(unescape(encodeURIComponent(str)))}?=`;
}
