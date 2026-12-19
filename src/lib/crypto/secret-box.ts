import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Authenticated encryption for secrets we must keep but never expose: an
 * integration's POS credentials (SPEC 11.2, 13). AES-256-GCM with a random
 * 96-bit IV per message. The stored blob is `iv.ciphertext.tag`, each part
 * base64url, so it is self-describing and safe in a text column.
 *
 * The key is INTEGRATIONS_ENC_KEY: 32 bytes, base64 or base64url. Generate one
 * with `openssl rand -base64 32`. Rotating it makes old blobs undecryptable, so
 * re-encrypt stored credentials when you rotate.
 */
const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const KEY_BYTES = 32;
const SEP = ".";

function loadKey(): Buffer {
  const raw = process.env.INTEGRATIONS_ENC_KEY;
  if (!raw) throw new Error("INTEGRATIONS_ENC_KEY is not set");
  // Accept base64 or base64url; Buffer's base64 decoder reads both alphabets.
  const key = Buffer.from(raw, "base64");
  if (key.length !== KEY_BYTES) {
    throw new Error(`INTEGRATIONS_ENC_KEY must decode to ${KEY_BYTES} bytes, got ${key.length}`);
  }
  return key;
}

/** Encrypt a UTF-8 string into an `iv.ciphertext.tag` token (base64url parts). */
export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, loadKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, ciphertext, tag].map((part) => part.toString("base64url")).join(SEP);
}

/** Decrypt a token from {@link encryptSecret}. Throws if it was tampered with or the key is wrong. */
export function decryptSecret(token: string): string {
  const parts = token.split(SEP);
  if (parts.length !== 3) throw new Error("malformed secret token");
  const [iv, ciphertext, tag] = parts.map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv(ALGORITHM, loadKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

/** Encrypt an object as JSON. */
export function encryptJson(value: unknown): string {
  return encryptSecret(JSON.stringify(value));
}

/** Decrypt a token produced by {@link encryptJson} back into a typed object. */
export function decryptJson<T>(token: string): T {
  return JSON.parse(decryptSecret(token)) as T;
}
