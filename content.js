(() => {
  'use strict';

  function sanitizeText(value) {
    return String(value || '')
      .replace(/[<>"'&]/g, '')
      .trim();
  }

  function isValidMessage(message) {
    return Boolean(
      message &&
      typeof message === 'object' &&
      typeof message.type === 'string',
    );
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) {
      sendResponse({
        ok: false,
        error: 'Unauthorized sender.',
      });
      return false;
    }

    if (!isValidMessage(message)) {
      sendResponse({
        ok: false,
        error: 'Invalid message.',
      });
      return false;
    }

    switch (message.type) {
      case 'SANITIZE_TEXT': {
        sendResponse({
          ok: true,
          value: sanitizeText(message.value),
        });
        break;
      }

      case 'PING_CONTENT': {
        sendResponse({
          ok: true,
          message: 'Secure Vault content script is running.',
        });
        break;
      }

      default: {
        sendResponse({
          ok: false,
          error: 'Unknown message type.',
        });
      }
    }

    return false;
  });
})();
