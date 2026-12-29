import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const BCRYPT_SALT_ROUNDS = 12;

// OWASP minimum recommended Argon2id configuration (19 MiB RAM, 2 iterations, 1 lane)
// Pure-JS (@noble/hashes) with zero native .node binaries for universal serverless/Vercel compatibility.
const ARGON2ID_PARAMS = {
  m: 19456,
  t: 2,
  p: 1,
  dkLen: 32,
} as const;

function toUnpaddedBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64').replace(/=+$/g, '');
}

function fromBase64(b64: string): Buffer {
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

/**
 * Hash passwords using Argon2id (RFC 9106 PHC format: $argon2id$v=19$m=...,t=...,p=...$<salt>$<hash>).
 */
export async function hashPassword(password: string): Promise<string> {
  const { argon2idAsync } = await import('@noble/hashes/argon2.js');
  const salt = crypto.randomBytes(16);
  const derived = await argon2idAsync(password, salt, {
    m: ARGON2ID_PARAMS.m,
    t: ARGON2ID_PARAMS.t,
    p: ARGON2ID_PARAMS.p,
    dkLen: ARGON2ID_PARAMS.dkLen,
  });

  return `$argon2id$v=19$m=${ARGON2ID_PARAMS.m},t=${ARGON2ID_PARAMS.t},p=${ARGON2ID_PARAMS.p}$${toUnpaddedBase64(salt)}$${toUnpaddedBase64(derived)}`;
}

/**
 * Verify a password against an Argon2id PHC string ($argon2id$...)
 * or a legacy bcrypt ($2a$/$2b$/$2y$) hash using constant-time comparison.
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!hash || !password) return false;

  if (hash.startsWith('$argon2id$')) {
    try {
      const parts = hash.split('$');
      // ['', 'argon2id', 'v=19', 'm=...,t=...,p=...', '<salt>', '<digest>']
      if (parts.length !== 6) return false;

      const paramPairs = Object.fromEntries(
        parts[3].split(',').map((kv) => {
          const [k, v] = kv.split('=');
          return [k, Number(v)];
        })
      );
      const m = Number(paramPairs.m);
      const t = Number(paramPairs.t);
      const p = Number(paramPairs.p);
      if (!Number.isFinite(m) || !Number.isFinite(t) || !Number.isFinite(p) || m < 1024 || t < 1 || p < 1) {
        return false;
      }

      const salt = fromBase64(parts[4]);
      const expectedDigest = fromBase64(parts[5]);
      if (salt.length < 8 || expectedDigest.length < 16) return false;

      const { argon2idAsync } = await import('@noble/hashes/argon2.js');
      const actualDigest = await argon2idAsync(password, salt, {
        m,
        t,
        p,
        dkLen: expectedDigest.length,
      });

      return crypto.timingSafeEqual(Buffer.from(actualDigest), expectedDigest);
    } catch {
      return false;
    }
  }

  if (hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$')) {
    try {
      return await bcrypt.compare(password, hash);
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * Returns true when a stored hash uses a legacy algorithm (e.g. bcrypt)
 * or weaker Argon2id parameters and should be rehashed on next login.
 */
export function needsPasswordRehash(hash: string): boolean {
  if (!hash || !hash.startsWith('$argon2id$')) return true;
  const parts = hash.split('$');
  if (parts.length !== 6) return true;
  const expectedPrefix = `m=${ARGON2ID_PARAMS.m},t=${ARGON2ID_PARAMS.t},p=${ARGON2ID_PARAMS.p}`;
  return parts[3] !== expectedPrefix;
}

export async function verifyLegacyBcryptFallback(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export { BCRYPT_SALT_ROUNDS };
