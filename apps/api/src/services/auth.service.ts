import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getDb } from '../db/client.js';
import type { StaffRole, TokenPayload } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { generateSecureToken, sha256Hex, verifyPassword } from '../utils/crypto.js';

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: StaffRole;
  is_active: boolean;
}

function signAccess(u: { id: string; email: string; fullName: string; role: StaffRole }) {
  const payload: TokenPayload = { sub: u.id, email: u.email, fullName: u.fullName, role: u.role };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '20m' });
}

export async function loginStaff(email: string, password: string) {
  const db = getDb();
  const res = await db.query<UserRow>(
    'SELECT * FROM users WHERE LOWER(email) = LOWER($1)',
    [email.trim()]
  );
  const row = res.rows[0];
  if (!row || !row.is_active) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }
  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const user = { id: row.id, email: row.email, fullName: row.full_name, role: row.role };
  const accessToken = signAccess(user);
  const refreshRaw = generateSecureToken(32);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await db.query(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
    [user.id, sha256Hex(refreshRaw), expiresAt.toISOString()]
  );
  await db.query(
    `INSERT INTO audit_logs (actor_id, actor_email, action, entity_type, entity_id)
     VALUES ($1, $2, 'STAFF_LOGIN', 'users', $3)`,
    [user.id, user.email, user.id]
  );

  return { user, accessToken, refreshToken: refreshRaw };
}

export async function rotateRefresh(rawToken: string) {
  const db = getDb();
  const hash = sha256Hex(rawToken);
  return db.transaction(async (tx) => {
    const tRes = await tx.query<{
      id: string;
      user_id: string;
      expires_at: string;
      revoked_at: string | null;
    }>('SELECT * FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE', [hash]);
    const t = tRes.rows[0];
    if (!t || t.revoked_at || new Date(t.expires_at) <= new Date()) {
      throw new AppError(401, 'INVALID_REFRESH', 'Session expired.');
    }

    const uRes = await tx.query<UserRow>('SELECT * FROM users WHERE id = $1', [t.user_id]);
    const u = uRes.rows[0];
    if (!u || !u.is_active) throw new AppError(401, 'USER_INACTIVE', 'Account disabled.');

    await tx.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1', [t.id]);
    const user = { id: u.id, email: u.email, fullName: u.full_name, role: u.role };
    const nextRefresh = generateSecureToken(32);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await tx.query(
      'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, sha256Hex(nextRefresh), expiresAt.toISOString()]
    );
    return { user, accessToken: signAccess(user), refreshToken: nextRefresh };
  });
}

export async function revokeRefresh(rawToken: string) {
  const db = getDb();
  await db.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1', [
    sha256Hex(rawToken),
  ]);
}
