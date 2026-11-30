import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

const databaseUrl =
  process.env.DATABASE_URL || 'postgresql://user:pass@localhost:5432/eventpulse';

const needsSsl =
  databaseUrl.includes('neon.tech') ||
  databaseUrl.includes('supabase') ||
  databaseUrl.includes('render.com') ||
  databaseUrl.includes('sslmode=require');

export const pool = new Pool({
  connectionString: databaseUrl,
  ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});

export async function query(text, params) {
  return pool.query(text, params);
}

export default pool;
