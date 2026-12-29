import argon2 from 'argon2';
import bcrypt from 'bcryptjs';

const BCRYPT_SALT_ROUNDS = 12;

const ARGON2ID_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB (OWASP minimum recommended for Argon2id)
  timeCost: 3,
  parallelism: 1,
} as const;

/**
 * Hash new passwords using Argon2id (memory-hard, GPU/ASIC resistant).
 */
export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2ID_OPTIONS);
}

/**
 * Verify password against Argon2id ($argon2id$ / $argon2i$ / $argon2d$)
 * or legacy bcrypt ($2a$ / $2b$ / $2y$) hashes for seamless zero-downtime migration.
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!hash || !password) return false;

  if (hash.startsWith('$argon2')) {
    try {
      return await argon2.verify(hash, password);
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
 * Returns true if the stored hash uses a legacy algorithm (e.g. bcrypt)
 * and should be transparently rehashed to Argon2id on successful login.
 */
export function needsPasswordRehash(hash: string): boolean {
  if (!hash) return true;
  if (!hash.startsWith('$argon2id$')) return true;
  return argon2.needsRehash(hash, ARGON2ID_OPTIONS);
}

export async function verifyLegacyBcryptFallback(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export { BCRYPT_SALT_ROUNDS };
