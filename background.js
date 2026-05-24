import AuthManager from './utils/auth.js';
import SecureStorage from './utils/storage.js';

const ALARM_NAME = 'secureVaultAutoLockCheck';

async function initializeExtension() {
  const settings = await SecureStorage.loadSettings();

  if (settings.autoLock) {
    chrome.alarms.create(ALARM_NAME, {
      periodInMinutes: 1,
    });
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  try {
    await initializeExtension();
  } catch (error) {
    console.error('Initialization failed:', error.message);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  try {
    await AuthManager.lock();
    await initializeExtension();
  } catch (error) {
    console.error('Startup failed:', error.message);
  }
});

chrome.alarms.onAlarm.addListener(async alarm => {
  if (alarm.name !== ALARM_NAME) {
    return;
  }

  try {
    const settings = await SecureStorage.loadSettings();

    if (!settings.autoLock) {
      return;
    }

    await AuthManager.isSessionUnlocked();
  } catch (error) {
    console.error('Auto-lock check failed:', error.message);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) {
    sendResponse({
      ok: false,
      error: 'Unauthorized sender.',
    });
    return false;
  }

  (async () => {
    try {
      if (!message || typeof message !== 'object') {
        throw new Error('Invalid message.');
      }

      switch (message.type) {
        case 'PING': {
          sendResponse({
            ok: true,
            message: 'Secure Vault background is running.',
          });
          break;
        }

        case 'LOCK': {
          await AuthManager.lock();
          sendResponse({
            ok: true,
            locked: true,
          });
          break;
        }

        case 'CHECK_SESSION': {
          const unlocked = await AuthManager.isSessionUnlocked();
          sendResponse({
            ok: true,
            unlocked,
          });
          break;
        }

        case 'UPDATE_ACTIVITY': {
          await AuthManager.updateActivity();
          sendResponse({
            ok: true,
          });
          break;
        }

        case 'RESTART_AUTO_LOCK_ALARM': {
          const settings = await SecureStorage.loadSettings();

          chrome.alarms.clear(ALARM_NAME, () => {
            if (settings.autoLock) {
              chrome.alarms.create(ALARM_NAME, {
                periodInMinutes: 1,
              });
            }
          });

          sendResponse({
            ok: true,
          });
          break;
        }

        default: {
          throw new Error('Unknown message type.');
        }
      }
    } catch (error) {
      sendResponse({
        ok: false,
        error: error.message,
      });
    }
  })();

  return true;
});
