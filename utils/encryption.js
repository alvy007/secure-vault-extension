const SecureCrypto = (() => {
  'use strict';

  const TEXT_ENCODER = new TextEncoder();
  const TEXT_DECODER = new TextDecoder();

  const PBKDF2_ITERATIONS = 250000;
  const SALT_LENGTH = 16;
  const IV_LENGTH = 12;
  const KEY_LENGTH = 256;

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';

    for (let i = 0; i < bytes.byteLength; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }

    return btoa(binary);
  }

  function base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }

    return bytes.buffer;
  }

  function generateRandomBytes(length) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return bytes;
  }

  async function sha256(text) {
    const data = TEXT_ENCODER.encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return arrayBufferToBase64(hashBuffer);
  }

  async function deriveKey(password, saltBase64) {
    if (!password || typeof password !== 'string') {
      throw new Error('Password is required.');
    }

    const salt = base64ToArrayBuffer(saltBase64);

    const passwordKey = await crypto.subtle.importKey(
      'raw',
      TEXT_ENCODER.encode(password),
      'PBKDF2',
      false,
      ['deriveKey'],
    );

    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      passwordKey,
      {
        name: 'AES-GCM',
        length: KEY_LENGTH,
      },
      false,
      ['encrypt', 'decrypt'],
    );
  }

  async function encryptText(plainText, password) {
    if (typeof plainText !== 'string') {
      throw new Error('Text must be a string.');
    }

    if (!password || typeof password !== 'string') {
      throw new Error('Password is required.');
    }

    const salt = generateRandomBytes(SALT_LENGTH);
    const iv = generateRandomBytes(IV_LENGTH);

    const saltBase64 = arrayBufferToBase64(salt.buffer);
    const ivBase64 = arrayBufferToBase64(iv.buffer);

    const key = await deriveKey(password, saltBase64);

    const encryptedBuffer = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      TEXT_ENCODER.encode(plainText),
    );

    return {
      version: 1,
      algorithm: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      salt: saltBase64,
      iv: ivBase64,
      data: arrayBufferToBase64(encryptedBuffer),
    };
  }

  async function decryptText(encryptedPayload, password) {
    if (!encryptedPayload || typeof encryptedPayload !== 'object') {
      throw new Error('Invalid encrypted payload.');
    }

    if (!password || typeof password !== 'string') {
      throw new Error('Password is required.');
    }

    const requiredFields = ['salt', 'iv', 'data'];

    for (const field of requiredFields) {
      if (!encryptedPayload[field]) {
        throw new Error(`Missing encrypted field: ${field}`);
      }
    }

    const key = await deriveKey(password, encryptedPayload.salt);
    const iv = new Uint8Array(base64ToArrayBuffer(encryptedPayload.iv));
    const encryptedData = base64ToArrayBuffer(encryptedPayload.data);

    try {
      const decryptedBuffer = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv,
        },
        key,
        encryptedData,
      );

      return TEXT_DECODER.decode(decryptedBuffer);
    } catch (error) {
      throw new Error(
        'Decryption failed. Password may be incorrect or data may be corrupted.',
      );
    }
  }

  function createSalt() {
    return arrayBufferToBase64(generateRandomBytes(SALT_LENGTH).buffer);
  }

  return {
    sha256,
    encryptText,
    decryptText,
    createSalt,
    arrayBufferToBase64,
    base64ToArrayBuffer,
  };
})();

export default SecureCrypto;
