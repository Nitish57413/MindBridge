const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 16;
const AUTH_TAG_BYTES = 16;

/**
 * Get 32-byte Buffer key from the hex ENCRYPTION_KEY env var.
 */
function getKey() {
  const { env } = require('../config/env');
  return Buffer.from(env.ENCRYPTION_KEY, 'hex');
}

/**
 * Encrypt a string with AES-256-GCM.
 * Returns: base64(iv + authTag + ciphertext)
 */
function encrypt(plaintext) {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  // Pack: iv (16) | authTag (16) | ciphertext
  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

/**
 * Decrypt a string produced by encrypt().
 */
function decrypt(ciphertext) {
  const buf = Buffer.from(ciphertext, 'base64');
  const iv = buf.slice(0, IV_BYTES);
  const authTag = buf.slice(IV_BYTES, IV_BYTES + AUTH_TAG_BYTES);
  const encrypted = buf.slice(IV_BYTES + AUTH_TAG_BYTES);
  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

/**
 * Hash a raw token (e.g. email verification, password reset) with SHA-256.
 * The plain token is sent to the user; only the hash is stored in DB.
 */
function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Generate a cryptographically random token + its hash.
 * rawToken → sent in email; tokenHash → stored in DB.
 */
function generateTokenPair() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  return { rawToken, tokenHash };
}

module.exports = { encrypt, decrypt, hashToken, generateTokenPair };
