import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');
const dbUrl = 'postgresql://tanishakumari@localhost:5432/virtual_hangout_test';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.DATABASE_URL = dbUrl;

// Fresh scratch schema per suite (setup runs once per test file,
// fileParallelism is disabled so suites never overlap).
execFileSync('npx', ['prisma', 'db', 'execute', '--schema', 'prisma/schema.prisma', '--stdin'], {
  cwd: serverRoot,
  input: 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;',
  stdio: ['pipe', 'inherit', 'inherit'],
  env: { ...process.env, DATABASE_URL: dbUrl },
});

execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
  cwd: serverRoot,
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: dbUrl },
});
