import SecureCrypto from './encryption.js';

const SecureStorage = (() => {
  'use strict';

  const STORAGE_KEYS = {
    VAULT: 'secureVault.encryptedVault',
    SETTINGS: 'secureVault.settings',
    MASTER_HASH: 'secureVault.masterHash',
    MASTER_SALT: 'secureVault.masterSalt',
    SESSION: 'secureVault.session',
  };

  const DEFAULT_SETTINGS = {
    autoLock: true,
    timeoutMinutes: 5,
    clipboardClearSeconds: 30,
  };

  function getStorage(keys) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.get(keys, result => {
        const error = chrome.runtime.lastError;

        if (error) {
          reject(new Error(error.message));
          return;
        }

        resolve(result);
      });
    });
  }

  function setStorage(items) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.set(items, () => {
        const error = chrome.runtime.lastError;

        if (error) {
          reject(new Error(error.message));
          return;
        }

        resolve();
      });
    });
  }

  function removeStorage(keys) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.remove(keys, () => {
        const error = chrome.runtime.lastError;

        if (error) {
          reject(new Error(error.message));
          return;
        }

        resolve();
      });
    });
  }

  async function saveSettings(settings) {
    const cleanSettings = {
      ...DEFAULT_SETTINGS,
      ...settings,
    };

    await setStorage({
      [STORAGE_KEYS.SETTINGS]: cleanSettings,
    });

    return cleanSettings;
  }

  async function loadSettings() {
    const result = await getStorage([STORAGE_KEYS.SETTINGS]);

    if (!result[STORAGE_KEYS.SETTINGS]) {
      return saveSettings(DEFAULT_SETTINGS);
    }

    return {
      ...DEFAULT_SETTINGS,
      ...result[STORAGE_KEYS.SETTINGS],
    };
  }

  async function saveMasterHash(masterHash, masterSalt) {
    if (!masterHash || !masterSalt) {
      throw new Error('Master hash and salt are required.');
    }

    await setStorage({
      [STORAGE_KEYS.MASTER_HASH]: masterHash,
      [STORAGE_KEYS.MASTER_SALT]: masterSalt,
    });
  }

  async function loadMasterAuth() {
    const result = await getStorage([
      STORAGE_KEYS.MASTER_HASH,
      STORAGE_KEYS.MASTER_SALT,
    ]);

    return {
      masterHash: result[STORAGE_KEYS.MASTER_HASH] || null,
      masterSalt: result[STORAGE_KEYS.MASTER_SALT] || null,
    };
  }

  async function saveEncryptedVault(vaultItems, masterPassword) {
    if (!Array.isArray(vaultItems)) {
      throw new Error('Vault data must be an array.');
    }

    const plainText = JSON.stringify(vaultItems);
    const encryptedPayload = await SecureCrypto.encryptText(
      plainText,
      masterPassword,
    );

    await setStorage({
      [STORAGE_KEYS.VAULT]: encryptedPayload,
    });

    return encryptedPayload;
  }

  async function loadEncryptedVault(masterPassword) {
    const result = await getStorage([STORAGE_KEYS.VAULT]);
    const encryptedPayload = result[STORAGE_KEYS.VAULT];

    if (!encryptedPayload) {
      return [];
    }

    const plainText = await SecureCrypto.decryptText(
      encryptedPayload,
      masterPassword,
    );

    try {
      const parsedData = JSON.parse(plainText);

      if (!Array.isArray(parsedData)) {
        return [];
      }

      return parsedData;
    } catch (error) {
      throw new Error('Vault data is corrupted.');
    }
  }

  async function exportEncryptedBackup() {
    const result = await getStorage([
      STORAGE_KEYS.VAULT,
      STORAGE_KEYS.SETTINGS,
      STORAGE_KEYS.MASTER_HASH,
      STORAGE_KEYS.MASTER_SALT,
    ]);

    return {
      app: 'Secure Vault',
      version: 1,
      exportedAt: new Date().toISOString(),
      vault: result[STORAGE_KEYS.VAULT] || null,
      settings: result[STORAGE_KEYS.SETTINGS] || DEFAULT_SETTINGS,
      masterHash: result[STORAGE_KEYS.MASTER_HASH] || null,
      masterSalt: result[STORAGE_KEYS.MASTER_SALT] || null,
    };
  }

  async function clearVault() {
    await removeStorage([STORAGE_KEYS.VAULT]);
  }

  async function clearAllData() {
    await removeStorage(Object.values(STORAGE_KEYS));
  }

  async function saveSession(sessionData) {
    await setStorage({
      [STORAGE_KEYS.SESSION]: sessionData,
    });
  }

  async function loadSession() {
    const result = await getStorage([STORAGE_KEYS.SESSION]);
    return result[STORAGE_KEYS.SESSION] || null;
  }

  async function clearSession() {
    await removeStorage([STORAGE_KEYS.SESSION]);
  }

  return {
    STORAGE_KEYS,
    DEFAULT_SETTINGS,
    getStorage,
    setStorage,
    removeStorage,
    saveSettings,
    loadSettings,
    saveMasterHash,
    loadMasterAuth,
    saveEncryptedVault,
    loadEncryptedVault,
    exportEncryptedBackup,
    clearVault,
    clearAllData,
    saveSession,
    loadSession,
    clearSession,
  };
})();

export default SecureStorage;
