import SecureStorage from '../utils/storage.js';
import AuthManager from '../utils/auth.js';

const elements = {
  alertBox: document.getElementById('alertBox'),
  autoLockToggle: document.getElementById('autoLockToggle'),
  timeoutMinutes: document.getElementById('timeoutMinutes'),
  clipboardClearSeconds: document.getElementById('clipboardClearSeconds'),
  saveSettingsButton: document.getElementById('saveSettingsButton'),
  exportBackupButton: document.getElementById('exportBackupButton'),
  clearAllButton: document.getElementById('clearAllButton'),
};

function showAlert(message, type = 'success') {
  elements.alertBox.textContent = message;
  elements.alertBox.className = `alert ${type}`;

  setTimeout(() => {
    elements.alertBox.textContent = '';
    elements.alertBox.className = 'alert hidden';
  }, 3500);
}

async function loadSettings() {
  try {
    const settings = await SecureStorage.loadSettings();

    elements.autoLockToggle.checked = Boolean(settings.autoLock);
    elements.timeoutMinutes.value = String(settings.timeoutMinutes || 5);
    elements.clipboardClearSeconds.value = String(
      settings.clipboardClearSeconds || 30,
    );
  } catch (error) {
    showAlert(error.message, 'error');
  }
}

async function saveSettings() {
  try {
    const settings = {
      autoLock: elements.autoLockToggle.checked,
      timeoutMinutes: Number(elements.timeoutMinutes.value),
      clipboardClearSeconds: Number(elements.clipboardClearSeconds.value),
    };

    await SecureStorage.saveSettings(settings);

    chrome.runtime.sendMessage({
      type: 'RESTART_AUTO_LOCK_ALARM',
    });

    showAlert('Settings saved successfully.');
  } catch (error) {
    showAlert(error.message, 'error');
  }
}

async function exportBackup() {
  try {
    const backup = await SecureStorage.exportEncryptedBackup();

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });

    const url = URL.createObjectURL(blob);
    const fileName = `secure-vault-backup-${Date.now()}.json`;

    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();

    URL.revokeObjectURL(url);

    showAlert('Encrypted backup exported.');
  } catch (error) {
    showAlert(error.message, 'error');
  }
}

async function clearAllData() {
  const confirmed = confirm(
    'This will permanently remove all Secure Vault data from this browser. Continue?',
  );

  if (!confirmed) {
    return;
  }

  try {
    await AuthManager.resetAllData();
    await loadSettings();
    showAlert('All Secure Vault data cleared.');
  } catch (error) {
    showAlert(error.message, 'error');
  }
}

function registerEvents() {
  elements.saveSettingsButton.addEventListener('click', saveSettings);
  elements.exportBackupButton.addEventListener('click', exportBackup);
  elements.clearAllButton.addEventListener('click', clearAllData);
}

async function init() {
  registerEvents();
  await loadSettings();
}

init();
