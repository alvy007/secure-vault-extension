# Secure Vault Extension

Secure Vault is a privacy-first Chrome extension for storing passwords, API
keys, notes, and other secrets locally with encryption.

## Features

- Master password protection
- Local encrypted vault storage
- AES-256-GCM encryption
- PBKDF2 key derivation
- SHA-256 password hash verification
- Auto-lock support
- Manual lock support
- Text encryptor and decryptor
- Clipboard copy with auto-clear
- Encrypted backup export
- No cloud server
- No analytics
- No tracking
- No third-party libraries

## Privacy First

Secure Vault does not send user data to any external server.

All vault data is stored locally in the browser using `chrome.storage.local`.
Secrets are encrypted before they are saved.

## Tech Stack

- Chrome Extension Manifest V3
- Vanilla HTML, CSS, and JavaScript
- Web Crypto API
- AES-GCM encryption
- PBKDF2 key derivation
- SHA-256 hashing
- chrome.storage.local

## Project Structure

```text
my-secure-extension/
├── manifest.json
├── background.js
├── content.js
├── README.md
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── options/
│   ├── options.html
│   ├── options.css
│   └── options.js
├── utils/
│   ├── encryption.js
│   ├── storage.js
│   └── auth.js
├── icons/
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
└── _locales/
    └── en/
        └── messages.json


## Local Installation

1. Open Chrome.
2. Go to `chrome://extensions/`.
3. Enable Developer mode.
4. Click Load unpacked.
5. Select the project folder that contains `manifest.json`.
6. Pin the extension from the toolbar.

## Security Notes

- Master password is not stored as plain text.
- Vault items are encrypted before storage.
- No remote scripts are used.
- No external JavaScript libraries are used.
- No unnecessary permissions are requested.
- Data can be cleared from the settings page.

## Version

1.0.0
```
