// Service worker: load dependencies then handle messages
importScripts('lib/jszip.min.js', 'utils/epub.js', 'utils/gmail.js');

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'sendToKindle') {
    handleSendToKindle(message.data)
      .then(result => sendResponse({ success: true, result }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // keep channel open for async response
  }
});

async function handleSendToKindle(articleData) {
  const { kindleEmail } = await chrome.storage.sync.get('kindleEmail');
  if (!kindleEmail) {
    throw new Error('Kindle email not configured. Please open Settings.');
  }

  const epubBytes = await generateEpub(articleData);

  await sendViaGmail({
    to: kindleEmail,
    subject: articleData.title,
    epubBytes,
    filename: sanitizeFilename(articleData.title) + '.epub',
  });
}

function sanitizeFilename(title) {
  return (title || 'article')
    .replace(/[\/\\:*?"<>|]/g, '')   // remove filesystem-invalid chars
    .replace(/\s+/g, '_')            // spaces → underscore
    .replace(/^\.+/, '')             // no leading dots
    .slice(0, 100) || 'article';
}
