import { getDb } from '../db/client.js';
import type { StaffRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { hashPassword, verifyPassword } from '../utils/crypto.js';

export interface StaffUserSummary {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
  isActive: boolean;
  createdAt: string;
}

export async function listStaffUsers(): Promise<StaffUserSummary[]> {
  const db = getDb();
  const res = await db.query<{
    id: string;
    email: string;
    full_name: string;
    role: StaffRole;
    is_active: boolean;
    created_at: string;
  }>(
    `SELECT id, email, full_name, role, is_active, created_at
     FROM users
     ORDER BY CASE role WHEN 'ADMIN' THEN 0 ELSE 1 END, created_at ASC`
  );

  return res.rows.map((r) => ({
    id: r.id,
    email: r.email,
    fullName: r.full_name,
    role: r.role,
    isActive: r.is_active,
    createdAt: r.created_at,
  }));
}

export async function createStaffUser(
  input: {
    email: string;
    fullName: string;
    password: string;
    role: StaffRole;
  },
  actor: { id: string; email: string }
): Promise<StaffUserSummary> {
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();

  const exists = await db.query<{ id: string }>(
    'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
    [normalizedEmail]
  );
  if (exists.rows.length > 0) {
    throw new AppError(409, 'EMAIL_EXISTS', 'A staff account with this email already exists.');
  }

  const pwHash = await hashPassword(input.password);
  return db.transaction(async (tx) => {
    const res = await tx.query<{
      id: string;
      email: string;
      full_name: string;
      role: StaffRole;
      is_active: boolean;
      created_at: string;
    }>(
      `INSERT INTO users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, full_name, role, is_active, created_at`,
      [normalizedEmail, pwHash, fullName, input.role]
    );
    const created = res.rows[0];

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_email, action, entity_type, entity_id, details)
       VALUES ($1, $2, 'STAFF_USER_CREATED', 'users', $3, $4)`,
      [
        actor.id,
        actor.email,
        String(created.id),
        JSON.stringify({ email: created.email, fullName: created.full_name, role: created.role }),
      ]
    );

    return {
      id: created.id,
      email: created.email,
      fullName: created.full_name,
      role: created.role,
      isActive: created.is_active,
      createdAt: created.created_at,
    };
  });
}

export async function setStaffUserActive(
  targetUserId: string,
  isActive: boolean,
  actor: { id: string; email: string }
): Promise<StaffUserSummary> {
  if (targetUserId === actor.id && !isActive) {
    throw new AppError(400, 'CANNOT_DEACTIVATE_SELF', 'You cannot deactivate your own active Admin account.');
  }

  const db = getDb();
  return db.transaction(async (tx) => {
    const res = await tx.query<{
      id: string;
      email: string;
      full_name: string;
      role: StaffRole;
      is_active: boolean;
      created_at: string;
    }>(
      `UPDATE users
       SET is_active = $1
       WHERE id = $2
       RETURNING id, email, full_name, role, is_active, created_at`,
      [isActive, targetUserId]
    );
    const updated = res.rows[0];
    if (!updated) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Staff user not found.');
    }

    if (!isActive) {
      await tx.query(
        'UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
        [targetUserId]
      );
    }

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_email, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, 'users', $4, $5)`,
      [
        actor.id,
        actor.email,
        isActive ? 'STAFF_USER_ACTIVATED' : 'STAFF_USER_DEACTIVATED',
        String(updated.id),
        JSON.stringify({ email: updated.email, role: updated.role, isActive }),
      ]
    );

    return {
      id: updated.id,
      email: updated.email,
      fullName: updated.full_name,
      role: updated.role,
      isActive: updated.is_active,
      createdAt: updated.created_at,
    };
  });
}

export async function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const res = await tx.query<{ id: string; email: string; password_hash: string; is_active: boolean }>(
      'SELECT id, email, password_hash, is_active FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    const user = res.rows[0];
    if (!user || !user.is_active) {
      throw new AppError(401, 'UNAUTHORIZED', 'Account not active.');
    }

    const ok = await verifyPassword(currentPassword, user.password_hash);
    if (!ok) {
      throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
    }

    const nextHash = await hashPassword(newPassword);
    await tx.query('UPDATE users SET password_hash = $1 WHERE id = $2', [nextHash, userId]);
    await tx.query(
      'UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
      [userId]
    );

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_email, action, entity_type, entity_id, details)
       VALUES ($1, $2, 'STAFF_PASSWORD_CHANGED', 'users', $3, $4)`,
      [user.id, user.email, String(user.id), JSON.stringify({ selfService: true })]
    );
  });
}
