import { createApp } from './app.js';
import { env } from './config/env.js';
import { getDb } from './db/client.js';
import { runMigrations } from './db/migrate.js';
import { seedDatabase } from './db/seed.js';
import { hashPassword } from './utils/crypto.js';

async function bootstrapProductionAdmin() {
  if (!env.INITIAL_ADMIN_EMAIL || !env.INITIAL_ADMIN_PASSWORD) return;
  const db = getDb();
  const existing = await db.query<{ c: string }>('SELECT COUNT(*)::text AS c FROM users');
  if (Number(existing.rows[0].c) > 0) return;

  const pwHash = await hashPassword(env.INITIAL_ADMIN_PASSWORD);
  const fullName = env.INITIAL_ADMIN_NAME?.trim() || 'LigtasBili Lead Administrator';
  const email = env.INITIAL_ADMIN_EMAIL.trim().toLowerCase();

  const res = await db.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, full_name, role)
     VALUES ($1, $2, $3, 'ADMIN')
     RETURNING id`,
    [email, pwHash, fullName]
  );

  await db.query(
    `INSERT INTO audit_logs (actor_id, actor_email, action, entity_type, entity_id, details)
     VALUES ($1, $2, 'PRODUCTION_ADMIN_BOOTSTRAPPED', 'users', $3, $4)`,
    [res.rows[0].id, email, String(res.rows[0].id), JSON.stringify({ role: 'ADMIN', mode: 'production' })]
  );
  console.log(`[LigtasBili API] Bootstrapped initial production ADMIN account (${email}).`);
}

async function bootstrap() {
  const db = getDb();
  await runMigrations(db);
  if (env.NODE_ENV !== 'production') {
    const seeded = await seedDatabase(db);
    if (seeded) console.log('[LigtasBili API] Seeded synthetic Philippine dataset.');
  } else {
    await bootstrapProductionAdmin();
  }

  const app = createApp();
  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`[LigtasBili API] Listening on http://0.0.0.0:${env.PORT} (env=${env.NODE_ENV}, db=${db.mode})`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[LigtasBili API] Fatal error:', err);
  process.exit(1);
});
