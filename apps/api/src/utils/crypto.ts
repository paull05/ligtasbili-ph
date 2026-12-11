import crypto from 'node:crypto';
import { env } from '../config/env.js';

export type IdentifierType = 'MOBILE_EWALLET' | 'BANK_ACCOUNT' | 'SHOP_URL';

function scryptPromise(
  password: string,
  salt: string,
  keylen: number,
  options: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptPromise(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, n, r, p, salt, expectedHex] = parts;
  const derived = await scryptPromise(password, salt, 64, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });
  const expected = Buffer.from(expectedHex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function sha256Hex(input: string | Buffer): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function generateSecureToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Canonicalizes PH mobile numbers (+63917... -> 0917...), bank numbers, or shop URLs
 * then derives a one-way peppered HMAC-SHA256 hash + non-identifying masked preview.
 */
export function canonicalizeAndHashIdentifier(rawInput: string, type: IdentifierType): {
  canonical: string;
  hash: string;
  maskedPreview: string;
} {
  let clean = rawInput.trim();
  let canonical = clean;
  let maskedPreview = '••••';

  if (type === 'MOBILE_EWALLET') {
    const digits = clean.replace(/[^\d]/g, '');
    if (digits.startsWith('639') && digits.length === 12) {
      canonical = `0${digits.slice(2)}`;
    } else {
      canonical = digits;
    }
    maskedPreview =
      canonical.length >= 7
        ? `${canonical.slice(0, 4)}••••${canonical.slice(-3)}`
        : `${canonical.slice(0, 2)}••••`;
  } else if (type === 'BANK_ACCOUNT') {
    canonical = clean.replace(/[\s-]/g, '').toUpperCase();
    maskedPreview =
      canonical.length >= 8
        ? `${canonical.slice(0, 4)}••••${canonical.slice(-4)}`
        : `••••${canonical.slice(-3)}`;
  } else {
    canonical = clean
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/+$/, '');
    const parts = canonical.split('/');
    if (parts.length >= 2 && parts[1].length > 3) {
      maskedPreview = `${parts[0]}/${parts[1].slice(0, 2)}••••${parts[1].slice(-2)}`;
    } else if (canonical.length > 6) {
      maskedPreview = `${canonical.slice(0, 4)}••••${canonical.slice(-3)}`;
    } else {
      maskedPreview = `${canonical.slice(0, 2)}••••`;
    }
  }

  const hash = crypto
    .createHmac('sha256', env.HMAC_IDENTIFIER_PEPPER)
    .update(`${type}:${canonical}`)
    .digest('hex');

  return { canonical, hash, maskedPreview };
}

export function hashReporterFingerprint(rawKey: string): string {
  return crypto
    .createHmac('sha256', env.HMAC_IDENTIFIER_PEPPER)
    .update(`REPORTER:${rawKey.trim().toLowerCase()}`)
    .digest('hex');
}
