import {
  Controller,
  Get,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DbService } from '../infra/db.service';
import { RedisService } from '../infra/redis.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly db: DbService,
    private readonly redis: RedisService,
  ) {}

  @Get('live')
  live() {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  @Get('ready')
  async ready() {
    const checks: Record<string, string> = {};

    try {
      await this.db.ping();
      checks.postgres = 'ok';
    } catch {
      checks.postgres = 'error';
    }

    try {
      await this.redis.ping();
      checks.redis = 'ok';
    } catch {
      checks.redis = 'error';
    }

    const healthy = Object.values(checks).every((v) => v === 'ok');
    if (!healthy) {
      throw new ServiceUnavailableException({ status: 'degraded', checks });
    }

    return { status: 'ok', checks, timestamp: new Date().toISOString() };
  }
}
