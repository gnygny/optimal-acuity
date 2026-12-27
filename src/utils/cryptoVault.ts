import type { EncryptedVaultEnvelope } from '../types';

const KDF_ITERATIONS = 310_000;
const HYBRID_NOTE =
  'Web preview: PBKDF2-SHA512 + AES-256-GCM (Web Crypto). Native Rust build (rust-sooty/): Argon2id + ML-KEM-1024/X25519 hybrid KEM + AES-256-GCM/ChaCha20-Poly1305.';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const data = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function deriveAesKey(passphrase: string, salt: Uint8Array, iterations = KDF_ITERATIONS): Promise<CryptoKey> {
  const rawPass = new TextEncoder().encode(passphrase);
  const baseKey = await globalThis.crypto.subtle.importKey('raw', rawPass, 'PBKDF2', false, ['deriveKey']);
  const saltBuf = new Uint8Array(salt.byteLength);
  saltBuf.set(salt);
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuf.buffer,
      iterations,
      hash: 'SHA-512',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts any JSON-serializable payload with zero-knowledge passphrase derivation.
 * Passphrase never leaves the client; random salt & 96-bit IV generated per seal.
 */
export async function encryptVaultPayload(
  payload: unknown,
  passphrase: string
): Promise<EncryptedVaultEnvelope> {
  if (!passphrase || passphrase.length < 8) {
    throw new Error('Passphrase must contain at least 8 characters.');
  }
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);

  const key = await deriveAesKey(passphrase, salt, KDF_ITERATIONS);
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const ctBuf = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  const ctBytes = new Uint8Array(ctBuf);
  const ciphertextBase64 = bytesToBase64(ctBytes);
  const integritySha256 = await sha256Hex(ciphertextBase64);

  return {
    format: 'sootyvault-v1',
    kdf: 'PBKDF2-SHA512',
    iterations: KDF_ITERATIONS,
    cipher: 'AES-256-GCM',
    hybridSchemeNote: HYBRID_NOTE,
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    ciphertextBase64,
    integritySha256,
    updatedAt: Date.now(),
  };
}

export async function decryptVaultPayload<T>(
  envelope: EncryptedVaultEnvelope,
  passphrase: string
): Promise<T> {
  if (!envelope || envelope.format !== 'sootyvault-v1') {
    throw new Error('Unsupported vault envelope format.');
  }
  const computed = await sha256Hex(envelope.ciphertextBase64);
  if (computed !== envelope.integritySha256) {
    throw new Error('Vault integrity verification failed (SHA-256 mismatch).');
  }
  const salt = base64ToBytes(envelope.saltBase64);
  const iv = base64ToBytes(envelope.ivBase64);
  const ciphertext = base64ToBytes(envelope.ciphertextBase64);
  const ivBuf = new Uint8Array(iv.byteLength);
  ivBuf.set(iv);
  const ctBuf = new Uint8Array(ciphertext.byteLength);
  ctBuf.set(ciphertext);

  const key = await deriveAesKey(passphrase, salt, envelope.iterations || KDF_ITERATIONS);
  try {
    const ptBuf = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivBuf.buffer },
      key,
      ctBuf.buffer
    );
    const json = new TextDecoder().decode(ptBuf);
    return JSON.parse(json) as T;
  } catch {
    throw new Error('Invalid passphrase or tampered ciphertext.');
  }
}

export function validateEnvelopeShape(candidate: unknown): candidate is EncryptedVaultEnvelope {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Record<string, unknown>;
  return (
    obj.format === 'sootyvault-v1' &&
    typeof obj.saltBase64 === 'string' &&
    typeof obj.ivBase64 === 'string' &&
    typeof obj.ciphertextBase64 === 'string' &&
    typeof obj.integritySha256 === 'string' &&
    typeof obj.iterations === 'number' &&
    obj.iterations >= 100_000
  );
}
