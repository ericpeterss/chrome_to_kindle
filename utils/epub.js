// EPUB generation — runs in service worker context via importScripts
// JSZip is available as global (loaded before this file via importScripts)

/**
 * Generate an EPUB file from article data.
 * @param {Object} article - { title, content, byline, siteName, url, lang }
 * @returns {Promise<Uint8Array>}
 */
async function generateEpub(article) {
  /* global JSZip */
  const zip = new JSZip();

  const bookId = 'urn:uuid:' + generateUUID();
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

  // 1. mimetype — must be first and uncompressed
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  // 2. META-INF/container.xml
  zip.file('META-INF/container.xml', buildContainerXml());

  // 3. OEBPS/content.opf
  zip.file('OEBPS/content.opf', buildContentOpf({
    bookId,
    title: article.title,
    author: article.byline,
    lang: article.lang,
    date: now,
  }));

  // 4. OEBPS/toc.ncx
  zip.file('OEBPS/toc.ncx', buildTocNcx({ bookId, title: article.title }));

  // 5. OEBPS/chapter.xhtml
  zip.file('OEBPS/chapter.xhtml', buildChapterXhtml({
    title: article.title,
    content: article.content,
    byline: article.byline,
    siteName: article.siteName,
    url: article.url,
  }));

  // 6. OEBPS/style.css
  zip.file('OEBPS/style.css', buildStyleCss());

  return zip.generateAsync({
    type: 'uint8array',
    mimeType: 'application/epub+zip',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

// ── Templates ─────────────────────────────────────────────────────────────────

function buildContainerXml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;
}

function buildContentOpf({ bookId, title, author, lang, date }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
    <dc:identifier id="bookid">${xmlEsc(bookId)}</dc:identifier>
    <dc:title>${xmlEsc(title)}</dc:title>
    <dc:creator opf:role="aut">${xmlEsc(author || 'Unknown')}</dc:creator>
    <dc:language>${xmlEsc(lang || 'en')}</dc:language>
    <dc:date>${xmlEsc(date)}</dc:date>
    <dc:publisher>Save to Kindle Extension</dc:publisher>
  </metadata>
  <manifest>
    <item id="ncx"      href="toc.ncx"       media-type="application/x-dtbncx+xml"/>
    <item id="chapter1" href="chapter.xhtml" media-type="application/xhtml+xml"/>
    <item id="css"      href="style.css"     media-type="text/css"/>
  </manifest>
  <spine toc="ncx">
    <itemref idref="chapter1"/>
  </spine>
</package>`;
}

function buildTocNcx({ bookId, title }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE ncx PUBLIC "-//NISO//DTD ncx 2005-1//EN" "http://www.daisy.org/z3986/2005/ncx-2005-1.dtd">
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${xmlEsc(bookId)}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${xmlEsc(title)}</text></docTitle>
  <navMap>
    <navPoint id="navpoint-1" playOrder="1">
      <navLabel><text>${xmlEsc(title)}</text></navLabel>
      <content src="chapter.xhtml"/>
    </navPoint>
  </navMap>
</ncx>`;
}

function buildChapterXhtml({ title, content, byline, siteName, url }) {
  const cleanContent = sanitizeForXhtml(content || '<p>No content extracted.</p>');
  const meta = [byline, siteName].filter(Boolean).join(' · ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en">
<head>
  <meta http-equiv="Content-Type" content="application/xhtml+xml; charset=utf-8"/>
  <title>${xmlEsc(title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
  <div class="article-header">
    <h1 class="article-title">${xmlEsc(title)}</h1>
    ${meta ? `<p class="article-meta">${xmlEsc(meta)}</p>` : ''}
    ${url ? `<p class="article-url"><a href="${xmlEsc(url)}">${xmlEsc(url)}</a></p>` : ''}
  </div>
  <div class="article-content">
    ${cleanContent}
  </div>
</body>
</html>`;
}

function buildStyleCss() {
  return `body {
  font-family: Georgia, "Times New Roman", serif;
  font-size: 1em;
  line-height: 1.6;
  margin: 0;
  padding: 0 1em;
  color: #1a1a1a;
}
.article-header {
  border-bottom: 1px solid #ccc;
  margin-bottom: 1.5em;
  padding-bottom: 0.75em;
}
h1.article-title { font-size: 1.6em; line-height: 1.3; margin: 0 0 0.4em 0; }
.article-meta { font-size: 0.85em; color: #555; margin: 0 0 0.25em 0; }
.article-url { font-size: 0.75em; color: #888; word-break: break-all; }
.article-content h1, .article-content h2, .article-content h3,
.article-content h4, .article-content h5, .article-content h6 {
  margin-top: 1.4em; margin-bottom: 0.4em; line-height: 1.3;
}
.article-content p { margin: 0.8em 0; text-align: justify; }
.article-content a { color: #333; text-decoration: underline; }
.article-content img { max-width: 100%; height: auto; display: block; margin: 1em auto; }
.article-content pre, .article-content code {
  font-family: "Courier New", Courier, monospace;
  font-size: 0.9em; background: #f5f5f5;
  padding: 0.2em 0.4em; border-radius: 2px;
}
.article-content pre { padding: 1em; overflow: auto; white-space: pre-wrap; word-wrap: break-word; }
.article-content blockquote { margin: 1em 0; padding: 0 1em; border-left: 3px solid #ccc; color: #555; }
.article-content ul, .article-content ol { padding-left: 1.5em; }
.article-content figure { margin: 1em 0; text-align: center; }
.article-content figcaption { font-size: 0.85em; color: #666; margin-top: 0.3em; }
`;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function xmlEsc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeForXhtml(html) {
  // Remove scripts and styles
  html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  html = html.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
  // Remove images (external URLs won't resolve in EPUB readers)
  html = html.replace(/<img[^>]*\/?>/gi, '');
  html = html.replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi, '');
  // Self-close void elements for XHTML compliance
  const voids = ['area','base','br','col','embed','hr','input','link','meta','param','source','track','wbr'];
  for (const tag of voids) {
    html = html.replace(new RegExp(`<(${tag})(\\s[^>]*[^/])?>`, 'gi'), '<$1$2/>');
  }
  // Strip data-* attributes and event handlers
  html = html.replace(/\s(?:data-[\w-]+|on\w+)="[^"]*"/g, '');
  html = html.replace(/\s(?:data-[\w-]+|on\w+)='[^']*'/g, '');
  return html;
}

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
