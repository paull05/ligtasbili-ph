import { createApp } from './app.js';
import { env } from './config/env.js';
import { getDb } from './db/client.js';
import { runMigrations } from './db/migrate.js';
import { seedDatabase } from './db/seed.js';

async function bootstrap() {
  const db = getDb();
  await runMigrations(db);
  if (env.NODE_ENV !== 'production') {
    const seeded = await seedDatabase(db);
    if (seeded) console.log('[LigtasBili API] Seeded synthetic Philippine dataset.');
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[LigtasBili API] Listening on http://localhost:${env.PORT} (db=${db.mode})`);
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
