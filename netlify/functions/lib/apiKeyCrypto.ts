import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const VERSION_PREFIX = "enc:v1:";
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export class ApiKeyCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiKeyCryptoError";
  }
}

function getEncryptionKey(): Buffer {
  const raw = process.env.API_KEY_ENCRYPTION_KEY;
  if (!raw || !raw.trim()) {
    throw new ApiKeyCryptoError(
      "Server API key encryption is not configured (missing API_KEY_ENCRYPTION_KEY)"
    );
  }

  const encoded = raw.trim();
  if (!BASE64_PATTERN.test(encoded)) {
    throw new ApiKeyCryptoError("API_KEY_ENCRYPTION_KEY is not valid Base64");
  }

  const key = Buffer.from(encoded, "base64");
  if (key.length !== KEY_BYTES) {
    throw new ApiKeyCryptoError("API_KEY_ENCRYPTION_KEY must decode to exactly 32 bytes");
  }

  return key;
}

export function isEncryptedStoredKey(stored: string): boolean {
  return typeof stored === "string" && stored.startsWith(VERSION_PREFIX);
}

export function encryptApiKey(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const payload = Buffer.concat([iv, tag, ciphertext]);
  return VERSION_PREFIX + payload.toString("base64");
}

export function decryptApiKey(stored: string): string {
  const value = typeof stored === "string" ? stored.trim() : "";
  if (!value) {
    throw new ApiKeyCryptoError("Stored API key is empty");
  }
  if (isEncryptedStoredKey(value)) {
    return decryptV1(value);
  }
  return decodeLegacyBase64(value);
}

function decryptV1(value: string): string {
  const payload = decodeStrictBase64(value.slice(VERSION_PREFIX.length));
  if (payload.length <= IV_BYTES + TAG_BYTES) {
    throw new ApiKeyCryptoError("Stored API key payload is malformed");
  }

  const key = getEncryptionKey();
  const iv = payload.subarray(0, IV_BYTES);
  const tag = payload.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const data = payload.subarray(IV_BYTES + TAG_BYTES);

  try {
    const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    throw new ApiKeyCryptoError(
      "Stored API key failed authentication (wrong API_KEY_ENCRYPTION_KEY or tampered value)"
    );
  }
}

function decodeStrictBase64(value: string): Buffer {
  if (!value || value.length % 4 !== 0 || !BASE64_PATTERN.test(value)) {
    throw new ApiKeyCryptoError("Stored API key payload is not valid Base64");
  }
  const decoded = Buffer.from(value, "base64");
  if (decoded.toString("base64") !== value) {
    throw new ApiKeyCryptoError("Stored API key payload is not canonical Base64");
  }
  return decoded;
}

function decodeLegacyBase64(value: string): string {
  if (!BASE64_PATTERN.test(value)) {
    throw new ApiKeyCryptoError("Stored API key is not in a recognized format");
  }
  const decoded = Buffer.from(value, "base64").toString("latin1");
  if (!decoded.trim()) {
    throw new ApiKeyCryptoError("Stored API key decoded to an empty value");
  }
  return decoded;
}
