import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function resolveSslOption(connectionString?: string): boolean | { rejectUnauthorized: boolean } | undefined {
  const explicit = process.env['DATABASE_SSL']?.toLowerCase();
  if (explicit === 'true' || explicit === 'require') {
    return { rejectUnauthorized: false };
  }
  if (explicit === 'false') {
    return false;
  }
  if (!connectionString) return undefined;
  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname.toLowerCase();
    const isInternal =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.railway.internal') ||
      host.endsWith('.internal');
    if (isInternal) return false;
    return { rejectUnauthorized: false };
  } catch {
    return undefined;
  }
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = process.env['DATABASE_URL']?.trim();
    const ssl = resolveSslOption(connectionString);

    global._postgresPool = connectionString
      ? new Pool({
          connectionString,
          ssl,
          max: 15,
          connectionTimeoutMillis: 15000,
        })
      : new Pool({
          host: process.env['SQL_HOST'],
          user: process.env['SQL_USER'],
          password: process.env['SQL_PASSWORD'],
          database: process.env['SQL_DB_NAME'],
          max: 10,
          connectionTimeoutMillis: 15000,
        });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
export const dbPool = pool;
