// Content script: runs in page context to extract article content via Readability

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'extractContent') {
    try {
      const result = extractArticle();
      sendResponse({ success: true, data: result });
    } catch (err) {
      sendResponse({ success: false, error: err.message });
    }
  }
  return true; // keep channel open for async response
});

function extractArticle() {
  // Clone the document so Readability doesn't mutate the live DOM
  const docClone = document.cloneNode(true);
  const reader = new Readability(docClone);
  const article = reader.parse();

  if (!article) {
    throw new Error('Could not extract article content from this page.');
  }

  return {
    title: article.title || document.title || 'Untitled Article',
    content: article.content,    // HTML string
    textContent: article.textContent,
    byline: article.byline || '',
    siteName: article.siteName || window.location.hostname,
    url: window.location.href,
    lang: article.lang || document.documentElement.lang || 'en',
  };
}
