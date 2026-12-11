import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');
const dbFile = path.join(serverRoot, 'prisma', 'test.db');

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
// Absolute SQLite URL so the Prisma client resolves it deterministically.
process.env.DATABASE_URL = `file:${dbFile}`;

// Fresh scratch database per suite (setup runs once per test file).
for (const f of [dbFile, `${dbFile}-journal`]) {
  if (fs.existsSync(f)) fs.unlinkSync(f);
}

execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
  cwd: serverRoot,
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: `file:${dbFile}` },
});
