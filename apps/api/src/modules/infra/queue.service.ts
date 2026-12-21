import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import Redis from 'ioredis';

export const QUEUE_NAMES = {
  RECONCILIATION: 'reconciliation',
  EMAIL: 'email',
  CA_OUTBOX: 'ca-outbox',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly redisUrl: string;
  private readonly connections: Redis[] = [];
  private readonly queues = new Map<QueueName, Queue>();

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.redisUrl = config.getOrThrow<string>('REDIS_URL');
  }

  /**
   * Dedicated ioredis connection factory for BullMQ queues and workers.
   * BullMQ requires `maxRetriesPerRequest: null`, unlike the HTTP API's
   * fail-fast RedisService (`maxRetriesPerRequest: 2`).
   */
  createWorkerConnection(label = 'bullmq'): Redis {
    const connection = new Redis(this.redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
    });

    connection.on('error', (err) => {
      this.logger.warn(`BullMQ Redis error (${label}): ${err.message}`);
    });

    this.connections.push(connection);
    return connection;
  }

  getQueue(name: QueueName): Queue {
    const existing = this.queues.get(name);
    if (existing) {
      return existing;
    }

    const queue = new Queue(name, {
      connection: this.createWorkerConnection(`queue:${name}`),
    });
    this.queues.set(name, queue);
    return queue;
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled(
      Array.from(this.queues.values()).map((queue) => queue.close()),
    );
    this.queues.clear();

    await Promise.allSettled(
      this.connections
        .filter((conn) => conn.status !== 'end')
        .map((conn) => conn.quit()),
    );
    this.connections.length = 0;
  }
}
