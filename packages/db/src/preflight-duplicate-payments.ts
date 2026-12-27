import { Client } from 'pg';
import { buildPgSslConfig } from './index';

interface DuplicatePaymentRow {
  payment_id: string;
  registration_count: string;
  registration_ids: string[];
}

/**
 * Read-only preflight check before applying `0002_registration_payment_uniqueness.sql`.
 * Reports any non-null `payment_id` currently linked to more than one row in `registrations`.
 * Never modifies or deletes data, and never prints credentials or personal information.
 */
async function main(): Promise<void> {
  const connectionString =
    process.env.SUPABASE_MIGRATION_URL ||
    process.env.DATABASE_DIRECT_URL ||
    process.env.DATABASE_URL ||
    '';

  if (!connectionString) {
    console.error(
      'ERROR: Set DATABASE_URL, DATABASE_DIRECT_URL, or SUPABASE_MIGRATION_URL before running this preflight.',
    );
    process.exitCode = 1;
    return;
  }

  const parsed = new URL(connectionString);
  const ssl = buildPgSslConfig(connectionString, process.env.SUPABASE_CA_CERT_PATH);
  const client = new Client({ connectionString, ssl });

  try {
    await client.connect();
    await client.query('BEGIN READ ONLY');

    const { rows } = await client.query<DuplicatePaymentRow>(`
      SELECT
        payment_id,
        COUNT(*)::text AS registration_count,
        ARRAY_AGG(id::text ORDER BY created_at ASC, id ASC) AS registration_ids
      FROM registrations
      WHERE payment_id IS NOT NULL
      GROUP BY payment_id
      HAVING COUNT(*) > 1
      ORDER BY COUNT(*) DESC, payment_id ASC
    `);

    await client.query('COMMIT');

    if (rows.length === 0) {
      console.log(
        `OK: No duplicate non-null registrations.payment_id rows found on ${parsed.hostname}${parsed.pathname}.`,
      );
      return;
    }

    console.error(
      `CONFLICT: Found ${rows.length} duplicate payment_id value(s) across registrations on ${parsed.hostname}${parsed.pathname}:`,
    );
    for (const row of rows) {
      console.error(
        `  - payment_id=${row.payment_id} count=${row.registration_count} registrations=[${row.registration_ids.join(', ')}]`,
      );
    }
    console.error(
      'Preflight aborted without modifying any records. Resolve conflicts manually before applying 0002_registration_payment_uniqueness.sql.',
    );
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => undefined);
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Preflight failed: ${message}`);
  process.exit(1);
});
