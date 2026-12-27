import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema';

export interface CreateDbOptions {
  /**
   * Optional path to a PEM CA certificate bundle (e.g. Supabase CA cert).
   * When provided for a non-local host, TLS certificate and hostname
   * verification are strictly enforced (`rejectUnauthorized: true`).
   */
  caCertPath?: string;
}

function isLocalHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '[::1]'
  );
}

export function buildPgSslConfig(
  connectionString: string,
  caCertPath?: string,
): PoolConfig['ssl'] {
  const parsed = new URL(connectionString);
  const hostname = parsed.hostname;
  const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();

  if (sslMode === 'no-verify') {
    throw new Error(
      'Insecure sslmode=no-verify is disallowed. Configure a trusted CA certificate instead.',
    );
  }

  // Local Docker Postgres works without TLS unless explicitly configured with a CA cert.
  if (isLocalHost(hostname) && !caCertPath) {
    return false;
  }

  if (caCertPath) {
    const resolvedCertPath = resolve(caCertPath);
    if (!existsSync(resolvedCertPath)) {
      throw new Error('Configured PostgreSQL CA certificate file was not found.');
    }
    return {
      ca: readFileSync(resolvedCertPath, 'utf8'),
      rejectUnauthorized: true,
      servername: hostname,
    };
  }

  // For remote hosts requiring TLS without a custom CA path, still verify strictly.
  if (sslMode === 'require' || sslMode === 'verify-full' || !isLocalHost(hostname)) {
    return {
      rejectUnauthorized: true,
      servername: hostname,
    };
  }

  return undefined;
}

export function createDb(connectionString: string, options: CreateDbOptions = {}) {
  const caCertPath =
    options.caCertPath ?? (process.env.SUPABASE_CA_CERT_PATH || undefined);
  const ssl = buildPgSslConfig(connectionString, caCertPath);

  const pool = new Pool({
    connectionString,
    ssl,
    // Keep per-instance pool modest when behind DO PgBouncer + 2 VPS nodes.
    max: Number(process.env.PG_POOL_MAX ?? 15),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  const db = drizzle(pool, { schema });
  return { db, pool };
}

export type Database = ReturnType<typeof createDb>['db'];
export * from './schema';
