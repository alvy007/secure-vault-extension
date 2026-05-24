import SecureCrypto from './encryption.js';
import SecureStorage from './storage.js';

const AuthManager = (() => {
  'use strict';

  const MIN_PASSWORD_LENGTH = 4;

  function validateMasterPassword(password) {
    if (!password || typeof password !== 'string') {
      return {
        valid: false,
        message: 'Master password is required.',
      };
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      return {
        valid: false,
        message: `Master password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      };
    }

    return {
      valid: true,
      message: 'Password is valid.',
    };
  }

  async function createPasswordHash(password, salt) {
    return SecureCrypto.sha256(`${salt}:${password}`);
  }

  async function isMasterPasswordSet() {
    const auth = await SecureStorage.loadMasterAuth();
    return Boolean(auth.masterHash && auth.masterSalt);
  }

  async function setupMasterPassword(password) {
    const validation = validateMasterPassword(password);

    if (!validation.valid) {
      throw new Error(validation.message);
    }

    const alreadySet = await isMasterPasswordSet();

    if (alreadySet) {
      throw new Error('Master password is already set.');
    }

    const masterSalt = SecureCrypto.createSalt();
    const masterHash = await createPasswordHash(password, masterSalt);

    await SecureStorage.saveMasterHash(masterHash, masterSalt);
    await SecureStorage.saveEncryptedVault([], password);

    await unlockSession();

    return true;
  }

  async function verifyMasterPassword(password) {
    const validation = validateMasterPassword(password);

    if (!validation.valid) {
      throw new Error(validation.message);
    }

    const auth = await SecureStorage.loadMasterAuth();

    if (!auth.masterHash || !auth.masterSalt) {
      throw new Error('Master password is not set.');
    }

    const attemptedHash = await createPasswordHash(password, auth.masterSalt);

    if (attemptedHash !== auth.masterHash) {
      throw new Error('Incorrect master password.');
    }

    return true;
  }

  async function unlock(password) {
    await verifyMasterPassword(password);
    await unlockSession();
    return true;
  }

  async function unlockSession() {
    const settings = await SecureStorage.loadSettings();
    const now = Date.now();

    const sessionData = {
      unlocked: true,
      unlockedAt: now,
      lastActivityAt: now,
      timeoutMinutes: settings.timeoutMinutes,
    };

    await SecureStorage.saveSession(sessionData);

    return sessionData;
  }

  async function updateActivity() {
    const session = await SecureStorage.loadSession();

    if (!session || !session.unlocked) {
      return null;
    }

    const updatedSession = {
      ...session,
      lastActivityAt: Date.now(),
    };

    await SecureStorage.saveSession(updatedSession);

    return updatedSession;
  }

  async function isSessionUnlocked() {
    const session = await SecureStorage.loadSession();
    const settings = await SecureStorage.loadSettings();

    if (!session || !session.unlocked) {
      return false;
    }

    if (!settings.autoLock) {
      return true;
    }

    const now = Date.now();
    const timeoutMs = Number(settings.timeoutMinutes || 5) * 60 * 1000;
    const lastActivityAt = Number(session.lastActivityAt || 0);

    if (now - lastActivityAt > timeoutMs) {
      await lock();
      return false;
    }

    return true;
  }

  async function lock() {
    await SecureStorage.clearSession();
    return true;
  }

  async function resetAllData() {
    await SecureStorage.clearAllData();
    return true;
  }

  return {
    MIN_PASSWORD_LENGTH,
    validateMasterPassword,
    isMasterPasswordSet,
    setupMasterPassword,
    verifyMasterPassword,
    unlock,
    unlockSession,
    updateActivity,
    isSessionUnlocked,
    lock,
    resetAllData,
  };
})();

export default AuthManager;
