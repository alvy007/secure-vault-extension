import SecureCrypto from '../utils/encryption.js';
import SecureStorage from '../utils/storage.js';
import AuthManager from '../utils/auth.js';

const state = {
  masterPassword: '',
  vaultItems: [],
  editingId: null,
};

const elements = {
  alertBox: document.getElementById('alertBox'),

  lockedScreen: document.getElementById('lockedScreen'),
  dashboardScreen: document.getElementById('dashboardScreen'),

  authTitle: document.getElementById('authTitle'),
  authSubtitle: document.getElementById('authSubtitle'),
  masterPassword: document.getElementById('masterPassword'),
  authButton: document.getElementById('authButton'),
  lockButton: document.getElementById('lockButton'),

  tabButtons: document.querySelectorAll('.tab-button'),
  tabPanels: document.querySelectorAll('.tab-panel'),

  secretName: document.getElementById('secretName'),
  secretValue: document.getElementById('secretValue'),
  saveSecretButton: document.getElementById('saveSecretButton'),
  secretList: document.getElementById('secretList'),
  secretCount: document.getElementById('secretCount'),

  textInput: document.getElementById('textInput'),
  textPassword: document.getElementById('textPassword'),
  textOutput: document.getElementById('textOutput'),
  encryptTextButton: document.getElementById('encryptTextButton'),
  decryptTextButton: document.getElementById('decryptTextButton'),
  copyOutputButton: document.getElementById('copyOutputButton'),

  autoLockToggle: document.getElementById('autoLockToggle'),
  timeoutMinutes: document.getElementById('timeoutMinutes'),
  saveSettingsButton: document.getElementById('saveSettingsButton'),
  exportBackupButton: document.getElementById('exportBackupButton'),
  openOptionsButton: document.getElementById('openOptionsButton'),
  clearAllButton: document.getElementById('clearAllButton'),
};

function showAlert(message, type = 'success') {
  elements.alertBox.textContent = message;
  elements.alertBox.className = `alert ${type}`;

  setTimeout(() => {
    elements.alertBox.className = 'alert hidden';
    elements.alertBox.textContent = '';
  }, 3500);
}

function showLockedScreen() {
  elements.lockedScreen.classList.remove('hidden');
  elements.dashboardScreen.classList.add('hidden');
  elements.lockButton.classList.add('hidden');
}

function showDashboardScreen() {
  elements.lockedScreen.classList.add('hidden');
  elements.dashboardScreen.classList.remove('hidden');
  elements.lockButton.classList.remove('hidden');
}

function sanitizeText(value) {
  return String(value || '').trim();
}

function createId() {
  return `${Date.now()}-${crypto.randomUUID()}`;
}

async function loadAuthState() {
  const isSet = await AuthManager.isMasterPasswordSet();

  if (isSet) {
    elements.authTitle.textContent = 'Unlock Vault';
    elements.authSubtitle.textContent =
      'Enter your master password to continue.';
    elements.authButton.textContent = 'Unlock';
    elements.masterPassword.setAttribute('autocomplete', 'current-password');
  } else {
    elements.authTitle.textContent = 'Create Master Password';
    elements.authSubtitle.textContent =
      'Set a master password to protect your vault.';
    elements.authButton.textContent = 'Create Vault';
    elements.masterPassword.setAttribute('autocomplete', 'new-password');
  }

  showLockedScreen();
}

async function handleAuth() {
  const password = elements.masterPassword.value;

  try {
    const isSet = await AuthManager.isMasterPasswordSet();

    if (isSet) {
      await AuthManager.unlock(password);
    } else {
      await AuthManager.setupMasterPassword(password);
    }

    state.masterPassword = password;
    elements.masterPassword.value = '';

    await loadVault();
    await loadSettings();
    showDashboardScreen();
    showAlert('Vault unlocked successfully.');
  } catch (error) {
    showAlert(error.message, 'error');
  }
}

async function loadVault() {
  state.vaultItems = await SecureStorage.loadEncryptedVault(
    state.masterPassword,
  );
  renderVaultList();
}

async function saveVault() {
  await SecureStorage.saveEncryptedVault(
    state.vaultItems,
    state.masterPassword,
  );
  renderVaultList();
}

function renderVaultList() {
  elements.secretCount.textContent = String(state.vaultItems.length);
  elements.secretList.innerHTML = '';

  if (state.vaultItems.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No secrets saved yet.';
    elements.secretList.appendChild(empty);
    return;
  }

  state.vaultItems.forEach(item => {
    const wrapper = document.createElement('div');
    wrapper.className = 'secret-item';

    const name = document.createElement('div');
    name.className = 'secret-name';
    name.textContent = item.name;

    const actions = document.createElement('div');
    actions.className = 'secret-actions';

    const copyButton = document.createElement('button');
    copyButton.className = 'small-button';
    copyButton.type = 'button';
    copyButton.textContent = 'Copy';
    copyButton.addEventListener('click', () => copySecret(item.id));

    const editButton = document.createElement('button');
    editButton.className = 'small-button';
    editButton.type = 'button';
    editButton.textContent = 'Edit';
    editButton.addEventListener('click', () => editSecret(item.id));

    const deleteButton = document.createElement('button');
    deleteButton.className = 'small-button danger';
    deleteButton.type = 'button';
    deleteButton.textContent = 'Delete';
    deleteButton.addEventListener('click', () => deleteSecret(item.id));

    actions.append(copyButton, editButton, deleteButton);
    wrapper.append(name, actions);
    elements.secretList.appendChild(wrapper);
  });
}

async function handleSaveSecret() {
  const name = sanitizeText(elements.secretName.value);
  const value = sanitizeText(elements.secretValue.value);

  if (!name || !value) {
    showAlert('Name and secret value are required.', 'error');
    return;
  }

  const now = new Date().toISOString();

  if (state.editingId) {
    state.vaultItems = state.vaultItems.map(item => {
      if (item.id !== state.editingId) {
        return item;
      }

      return {
        ...item,
        name,
        value,
        updatedAt: now,
      };
    });

    state.editingId = null;
    elements.saveSecretButton.textContent = 'Save Secret';
  } else {
    state.vaultItems.push({
      id: createId(),
      name,
      value,
      createdAt: now,
      updatedAt: now,
    });
  }

  elements.secretName.value = '';
  elements.secretValue.value = '';

  await saveVault();
  await AuthManager.updateActivity();

  showAlert('Secret saved.');
}

async function copySecret(id) {
  const item = state.vaultItems.find(secret => secret.id === id);

  if (!item) {
    showAlert('Secret not found.', 'error');
    return;
  }

  await navigator.clipboard.writeText(item.value);
  showAlert('Secret copied. Clipboard will clear soon.');

  const settings = await SecureStorage.loadSettings();
  const clearAfterMs = Number(settings.clipboardClearSeconds || 30) * 1000;

  setTimeout(async () => {
    try {
      await navigator.clipboard.writeText('');
    } catch (error) {
      // Clipboard clear may fail if popup is closed.
    }
  }, clearAfterMs);
}

function editSecret(id) {
  const item = state.vaultItems.find(secret => secret.id === id);

  if (!item) {
    showAlert('Secret not found.', 'error');
    return;
  }

  state.editingId = id;
  elements.secretName.value = item.name;
  elements.secretValue.value = item.value;
  elements.saveSecretButton.textContent = 'Update Secret';
  showTab('vaultTab');
}

async function deleteSecret(id) {
  const confirmed = confirm('Delete this secret?');

  if (!confirmed) {
    return;
  }

  state.vaultItems = state.vaultItems.filter(item => item.id !== id);
  await saveVault();
  showAlert('Secret deleted.');
}

async function handleEncryptText() {
  const text = elements.textInput.value;
  const password = elements.textPassword.value;

  if (!text || !password) {
    showAlert('Text and password are required.', 'error');
    return;
  }

  try {
    const encrypted = await SecureCrypto.encryptText(text, password);
    elements.textOutput.value = JSON.stringify(encrypted, null, 2);
    showAlert('Text encrypted.');
  } catch (error) {
    showAlert(error.message, 'error');
  }
}

async function handleDecryptText() {
  const text = elements.textInput.value;
  const password = elements.textPassword.value;

  if (!text || !password) {
    showAlert('Encrypted text and password are required.', 'error');
    return;
  }

  try {
    const parsed = JSON.parse(text);
    const decrypted = await SecureCrypto.decryptText(parsed, password);
    elements.textOutput.value = decrypted;
    showAlert('Text decrypted.');
  } catch (error) {
    showAlert('Decryption failed. Check password or encrypted text.', 'error');
  }
}

async function copyOutput() {
  const output = elements.textOutput.value;

  if (!output) {
    showAlert('No output to copy.', 'error');
    return;
  }

  await navigator.clipboard.writeText(output);
  showAlert('Output copied.');
}

function showTab(tabId) {
  elements.tabButtons.forEach(button => {
    button.classList.toggle('active', button.dataset.tab === tabId);
  });

  elements.tabPanels.forEach(panel => {
    panel.classList.toggle('active', panel.id === tabId);
  });
}

async function loadSettings() {
  const settings = await SecureStorage.loadSettings();

  elements.autoLockToggle.checked = Boolean(settings.autoLock);
  elements.timeoutMinutes.value = String(settings.timeoutMinutes || 5);
}

async function saveSettings() {
  const settings = {
    autoLock: elements.autoLockToggle.checked,
    timeoutMinutes: Number(elements.timeoutMinutes.value),
    clipboardClearSeconds: 30,
  };

  await SecureStorage.saveSettings(settings);

  chrome.runtime.sendMessage({
    type: 'RESTART_AUTO_LOCK_ALARM',
  });

  showAlert('Settings saved.');
}

async function exportBackup() {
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
}

async function clearAllData() {
  const confirmed = confirm(
    'This will delete all Secure Vault data. Continue?',
  );

  if (!confirmed) {
    return;
  }

  await AuthManager.resetAllData();

  state.masterPassword = '';
  state.vaultItems = [];
  state.editingId = null;

  elements.masterPassword.value = '';
  elements.secretName.value = '';
  elements.secretValue.value = '';

  await loadAuthState();
  showAlert('All data cleared.');
}

async function lockVault() {
  await AuthManager.lock();

  state.masterPassword = '';
  state.vaultItems = [];
  state.editingId = null;

  showLockedScreen();
  showAlert('Vault locked.');
}

function registerEvents() {
  elements.authButton.addEventListener('click', handleAuth);

  elements.masterPassword.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      handleAuth();
    }
  });

  elements.lockButton.addEventListener('click', lockVault);
  elements.saveSecretButton.addEventListener('click', handleSaveSecret);

  elements.encryptTextButton.addEventListener('click', handleEncryptText);
  elements.decryptTextButton.addEventListener('click', handleDecryptText);
  elements.copyOutputButton.addEventListener('click', copyOutput);

  elements.saveSettingsButton.addEventListener('click', saveSettings);
  elements.exportBackupButton.addEventListener('click', exportBackup);
  elements.clearAllButton.addEventListener('click', clearAllData);

  elements.openOptionsButton.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  elements.tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      showTab(button.dataset.tab);
    });
  });

  window.addEventListener('beforeunload', () => {
    chrome.runtime.sendMessage({
      type: 'LOCK',
    });
  });
}

async function init() {
  registerEvents();

  const unlocked = await AuthManager.isSessionUnlocked();

  if (unlocked) {
    await AuthManager.lock();
  }

  await loadAuthState();
}

init();
