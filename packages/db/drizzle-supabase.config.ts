import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'drizzle-kit';

function loadEnvIfPresent(filePath: string): void {
  if (existsSync(filePath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(filePath);
  }
}

// Load git-ignored API environment without printing any values.
loadEnvIfPresent(resolve(process.cwd(), '../../apps/api/.env'));
loadEnvIfPresent(resolve(process.cwd(), '.env'));

const EXPECTED_SESSION_POOLER_HOST =
  process.env.SUPABASE_EXPECTED_POOLER_HOST ??
  'aws-1-ap-northeast-2.pooler.supabase.com';
const EXPECTED_PROJECT_REF = process.env.SUPABASE_PROJECT_REF;

function requireValidatedSupabaseMigrationConfig() {
  // Strictly require SUPABASE_MIGRATION_URL — never fall back to DATABASE_DIRECT_URL.
  const rawUrl = process.env.SUPABASE_MIGRATION_URL?.trim();
  if (!rawUrl) {
    throw new Error(
      'Missing SUPABASE_MIGRATION_URL. Refusing to fall back to DATABASE_DIRECT_URL.',
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('SUPABASE_MIGRATION_URL is not a valid URL.');
  }

  if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
    throw new Error(
      'SUPABASE_MIGRATION_URL must use the postgresql:// protocol.',
    );
  }

  if (parsed.hostname !== EXPECTED_SESSION_POOLER_HOST) {
    throw new Error(
      'SUPABASE_MIGRATION_URL hostname does not match the expected Supabase Session Pooler host.',
    );
  }

  if (parsed.port !== '5432') {
    throw new Error(
      'SUPABASE_MIGRATION_URL must use port 5432 (Session Pooler).',
    );
  }

  if (parsed.pathname !== '/postgres') {
    throw new Error(
      'SUPABASE_MIGRATION_URL must target the "postgres" database.',
    );
  }

  const userParts = decodeURIComponent(parsed.username).split('.');
  if (userParts.length !== 2 || userParts[0] !== 'postgres' || !userParts[1]) {
    throw new Error(
      'SUPABASE_MIGRATION_URL username must follow the "postgres.<project-ref>" Session Pooler format.',
    );
  }

  if (EXPECTED_PROJECT_REF && userParts[1] !== EXPECTED_PROJECT_REF) {
    throw new Error(
      'SUPABASE_MIGRATION_URL project reference does not match SUPABASE_PROJECT_REF.',
    );
  }

  const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
  if (sslMode === 'no-verify' || sslMode === 'disable') {
    throw new Error(
      'Insecure sslmode is disallowed for Supabase migrations.',
    );
  }

  const rawCertPath = process.env.SUPABASE_CA_CERT_PATH?.trim();
  if (!rawCertPath) {
    throw new Error(
      'Missing SUPABASE_CA_CERT_PATH. A CA certificate file is required for verified TLS.',
    );
  }

  const certPath = resolve(rawCertPath);
  if (!existsSync(certPath)) {
    throw new Error('SUPABASE_CA_CERT_PATH file does not exist.');
  }

  const ca = readFileSync(certPath, 'utf8');

  return {
    host: parsed.hostname,
    port: 5432,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: 'postgres',
    ssl: {
      ca,
      rejectUnauthorized: true,
      servername: parsed.hostname,
    },
  };
}

export default defineConfig({
  schema: './src/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: requireValidatedSupabaseMigrationConfig(),
});
