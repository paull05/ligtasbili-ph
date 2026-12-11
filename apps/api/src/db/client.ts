import fs from 'node:fs';
import path from 'node:path';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import { PGlite } from '@electric-sql/pglite';
import { env } from '../config/env.js';

export interface QueryResponse<T extends QueryResultRow = QueryResultRow> {
  rows: T[];
  rowCount: number;
}

export interface DbExecutor {
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: unknown[]
  ): Promise<QueryResponse<T>>;
  exec(sql: string): Promise<void>;
}

export interface DatabaseClient extends DbExecutor {
  mode: 'postgres' | 'pglite';
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

class PgPoolAdapter implements DatabaseClient {
  mode: 'postgres' = 'postgres';
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString, max: 15 });
  }

  async query<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []) {
    const res = await this.pool.query<T>(sql, params);
    return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
  }

  async exec(sql: string) {
    await this.pool.query(sql);
  }

  async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const tx: DbExecutor = {
        query: async <R extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []) => {
          const res = await client.query<R>(sql, params);
          return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
        },
        exec: async (sql: string) => {
          await client.query(sql);
        },
      };
      const result = await fn(tx);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async close() {
    await this.pool.end();
  }
}

class PGliteAdapter implements DatabaseClient {
  mode: 'pglite' = 'pglite';
  private db: PGlite;
  private txQueue: Promise<unknown> = Promise.resolve();

  constructor(dataDir?: string) {
    if (dataDir && dataDir !== 'memory') {
      const resolved = path.resolve(process.cwd(), dataDir);
      fs.mkdirSync(resolved, { recursive: true });
      const pidFile = path.join(resolved, 'postmaster.pid');
      if (fs.existsSync(pidFile)) {
        try {
          fs.unlinkSync(pidFile);
        } catch {
          // ignore
        }
      }
      this.db = new PGlite(resolved);
    } else {
      this.db = new PGlite();
    }
  }

  async query<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []) {
    const res = await this.db.query<T>(sql, params);
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  }

  async exec(sql: string) {
    await this.db.exec(sql);
  }

  async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
    const run = async (): Promise<T> =>
      this.db.transaction(async (pgTx) => {
        const tx: DbExecutor = {
          query: async <R extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []) => {
            const res = await pgTx.query<R>(sql, params);
            return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
          },
          exec: async (sql: string) => {
            await pgTx.exec(sql);
          },
        };
        return fn(tx);
      });

    const next = this.txQueue.then(run, run);
    this.txQueue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  async close() {
    await this.db.close();
  }
}

export function createDatabaseClient(databaseUrl = env.DATABASE_URL): DatabaseClient {
  if (databaseUrl.startsWith('postgres://') || databaseUrl.startsWith('postgresql://')) {
    return new PgPoolAdapter(databaseUrl);
  }
  if (databaseUrl.startsWith('pglite://')) {
    const target = databaseUrl.replace(/^pglite:\/\//, '');
    return new PGliteAdapter(target === 'memory' ? 'memory' : target);
  }
  return new PGliteAdapter('./data/pgdata');
}

let singletonDb: DatabaseClient | null = null;

export function getDb(): DatabaseClient {
  if (!singletonDb) singletonDb = createDatabaseClient(env.DATABASE_URL);
  return singletonDb;
}

export function setDb(client: DatabaseClient) {
  singletonDb = client;
}
