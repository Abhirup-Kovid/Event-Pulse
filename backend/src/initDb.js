import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pool } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const schemaPath = path.resolve(__dirname, '../sql/schema.sql');
const seedPath = path.resolve(__dirname, '../sql/seed.sql');

export async function resetAndSeedDb() {
  const schemaSql = await readFile(schemaPath, 'utf8');
  const seedSql = await readFile(seedPath, 'utf8');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(schemaSql);
    await client.query(seedSql);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

const invokedDirectly =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (invokedDirectly) {
  try {
    await resetAndSeedDb();
    console.log('Database schema applied and seed data loaded.');
  } catch (err) {
    console.error('Failed to initialize database:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
