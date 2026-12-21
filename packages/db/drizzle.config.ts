import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'drizzle-kit';

function loadEnvIfPresent(filePath: string): void {
  if (existsSync(filePath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(filePath);
  }
}

// Load API env first, then root .env as fallback without overriding shell vars.
loadEnvIfPresent(resolve(process.cwd(), '../../apps/api/.env'));
loadEnvIfPresent(resolve(process.cwd(), '../../.env'));
loadEnvIfPresent(resolve(process.cwd(), '.env'));

export default defineConfig({
  schema: './src/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    // Use direct Postgres URL (non-PgBouncer) for migrations.
    url: process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL ?? '',
  },
});
