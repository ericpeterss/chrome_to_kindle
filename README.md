# Save to Kindle — Chrome Extension

A Chrome Extension (Manifest V3) that extracts article content from any webpage, converts it to EPUB, and sends it directly to your Kindle via Gmail — no backend server required.

## Features

- Extracts clean article text using [Mozilla Readability](https://github.com/mozilla/readability)
- Generates a properly formatted EPUB file in-browser using [JSZip](https://stuk.github.io/jszip/)
- Sends the EPUB to your Kindle email via the Gmail API (OAuth2)
- All processing happens locally — no data leaves your browser except the final email

## Setup

### 1. Configure Google OAuth

Before using the extension, you need your own Google OAuth Client ID:

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project → Enable the **Gmail API**
3. Go to **APIs & Services → OAuth consent screen** → set to External → add your Gmail as a test user
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**
   - Application type: **Chrome Extension**
   - Extension ID: copy from `chrome://extensions` after loading the extension
5. Copy the generated **Client ID**
6. Open `manifest.json` and replace the placeholder:
   ```json
   "client_id": "YOUR_OAUTH_CLIENT_ID.apps.googleusercontent.com"
   ```

### 2. Load the Extension

1. Open Chrome → `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** → select this folder
4. Copy the Extension ID shown on the card

### 3. Configure Settings

1. Click the extension icon → **⚙️ Settings**
2. Enter your **Kindle email** (find it at Amazon → Manage Your Content → Preferences → Personal Document Settings)
3. Add your Gmail address as an **approved sender** in those same Amazon settings
4. Click **Connect Google Account** and authorize

## Usage

1. Navigate to any article page
2. Click the **Save to Kindle** extension icon
3. Click **Send to Kindle**
4. Your Kindle device/app will receive the article within a few minutes

## Project Structure

```
├── manifest.json        # MV3 manifest (fill in your OAuth client_id)
├── background.js        # Service worker: EPUB generation + Gmail sending
├── content.js           # Injected script: extracts article via Readability
├── popup.html/js        # Extension popup UI
├── options.html/js      # Settings page (Kindle email, Google account)
├── utils/
│   ├── epub.js          # EPUB generation logic (uses JSZip)
│   └── gmail.js         # Gmail API + OAuth token handling
└── lib/
    ├── Readability.js   # Mozilla Readability
    └── jszip.min.js     # JSZip 3.10.1
```

## Privacy

- The extension only requests the `gmail.send` scope — it cannot read your emails
- Your Kindle email is stored in `chrome.storage.sync` (synced across your Chrome devices)
- No analytics, no tracking, no external servers

## License

MIT
