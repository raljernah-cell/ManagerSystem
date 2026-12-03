import 'dotenv/config';
import { resolve } from 'path';

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(
      `Missing required environment variable ${name}. Copy server/.env.example to server/.env and fill it in.`,
    );
  }
  if (process.env.NODE_ENV === 'production' && value.startsWith('change_me')) {
    throw new Error(`Environment variable ${name} still holds the template value; refusing to start.`);
  }
  return value;
}

export const config = {
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 4000),
  corsOrigins: (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  accessSecret: required('JWT_ACCESS_SECRET', 'dev_access_secret_change_me'),
  refreshSecret: required('JWT_REFRESH_SECRET', 'dev_refresh_secret_change_me'),
  accessTtl: process.env.ACCESS_TOKEN_TTL ?? '15m',
  refreshTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7),
  isProduction: process.env.NODE_ENV === 'production',
  maxFailedLogins: 5,
  lockMinutes: 15,
  /** Uploaded bytes live outside the database; only their metadata is a row. */
  storage: {
    dir: resolve(process.cwd(), process.env.STORAGE_DIR ?? '.storage'),
    bucket: process.env.STORAGE_BUCKET ?? 'local',
    maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES ?? 10 * 1024 * 1024),
  },
};
