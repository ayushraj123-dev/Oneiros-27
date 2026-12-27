import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createDb, type Database } from '@oneiros/db';
import type { Pool } from 'pg';

@Injectable()
export class DbService implements OnModuleDestroy {
  readonly db: Database;
  private readonly pool: Pool;

  constructor(@Inject(ConfigService) config: ConfigService) {
    const connectionString = config.getOrThrow<string>('DATABASE_URL');
    const caCertPath = config.get<string>('SUPABASE_CA_CERT_PATH');
    const created = createDb(connectionString, { caCertPath });
    this.db = created.db;
    this.pool = created.pool;
  }

  async ping(): Promise<boolean> {
    await this.pool.query('SELECT 1');
    return true;
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
