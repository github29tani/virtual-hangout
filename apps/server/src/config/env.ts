import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env from repo root, then apps/server, then apps/server/prisma defaults.
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function str(name: string, fallback?: string): string {
  const v = process.env[name];
  if (v !== undefined && v !== '') return v;
  if (fallback !== undefined) return fallback;
  throw new Error(`Missing required environment variable: ${name}`);
}

function optional(name: string): string | undefined {
  const v = process.env[name];
  return v === '' ? undefined : v;
}

const nodeEnv = process.env.NODE_ENV ?? 'development';

if (nodeEnv === 'development' || nodeEnv === 'production') {
  // Secrets are required in dev and prod so the app never starts with
  // placeholder signing keys.
  if (!process.env.JWT_ACCESS_SECRET) throw new Error('JWT_ACCESS_SECRET must be set');
  if (!process.env.JWT_REFRESH_SECRET) throw new Error('JWT_REFRESH_SECRET must be set');
}

export const env = {
  nodeEnv,
  port: Number(str('PORT', '4000')),
  clientUrl: str('CLIENT_URL', 'http://localhost:5173'),
  databaseUrl: str('DATABASE_URL', 'file:./dev.db'),
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev-insecure-access-secret',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-insecure-refresh-secret',
  accessTokenTtlSec: 15 * 60, // 15 minutes
  refreshTokenTtlSec: 30 * 24 * 60 * 60, // 30 days
  isProd: nodeEnv === 'production',
  email: {
    host: optional('EMAIL_HOST'),
    port: optional('EMAIL_PORT'),
    user: optional('EMAIL_USER'),
    password: optional('EMAIL_PASSWORD'),
    from: optional('EMAIL_FROM'),
  },
  upload: {
    maxSize: optional('UPLOAD_MAX_SIZE'),
    storagePath: optional('UPLOAD_STORAGE_PATH'),
  },
  seed: {
    adminUsername: optional('ADMIN_USERNAME'),
    adminEmail: optional('ADMIN_EMAIL'),
    adminPassword: optional('ADMIN_PASSWORD'),
    adminDisplayName: optional('ADMIN_DISPLAY_NAME'),
  },
} as const;

export const corsOrigins = (env.clientUrl.split(',').map((s) => s.trim()).filter(Boolean));
