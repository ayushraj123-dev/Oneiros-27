import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker, type Job } from 'bullmq';
import { DbService } from '../../modules/infra/db.service';
import {
  QUEUE_NAMES,
  QueueService,
} from '../../modules/infra/queue.service';

export interface CaOutboxJobData {
  creditId: string;
  paymentId: string;
  referralCode: string;
}

@Injectable()
export class CaOutboxProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CaOutboxProcessor.name);
  private worker?: Worker<CaOutboxJobData>;

  constructor(
    @Inject(QueueService) private readonly queueService: QueueService,
    @Inject(DbService) private readonly dbService: DbService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    this.worker = new Worker<CaOutboxJobData>(
      QUEUE_NAMES.CA_OUTBOX,
      async (job) => this.process(job),
      {
        connection: this.queueService.createWorkerConnection(
          `worker:${QUEUE_NAMES.CA_OUTBOX}`,
        ),
        concurrency: 2,
      },
    );

    this.worker.on('failed', (job, err) => {
      this.logger.error(
        `CA outbox job ${job?.id ?? 'unknown'} failed: ${err.message}`,
      );
    });

    this.logger.log(`Listening on queue "${QUEUE_NAMES.CA_OUTBOX}"`);
  }

  async process(job: Job<CaOutboxJobData>): Promise<void> {
    const webhookUrl = this.config.get<string>('CA_PORTAL_WEBHOOK_URL');
    // TODO: POST signed webhook payload to CA_PORTAL_WEBHOOK_URL and mark caReferralCredits.syncedToCaPortalAt via this.dbService.db.
    void this.dbService;
    this.logger.debug(
      `Processing CA outbox job ${job.id} (configured=${Boolean(webhookUrl)})`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
    }
  }
}
