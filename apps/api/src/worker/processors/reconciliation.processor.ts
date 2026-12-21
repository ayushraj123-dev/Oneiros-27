import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { Worker, type Job } from 'bullmq';
import { DbService } from '../../modules/infra/db.service';
import {
  QUEUE_NAMES,
  QueueService,
} from '../../modules/infra/queue.service';

export interface ReconciliationJobData {
  paymentId?: string;
  gatewayOrderId?: string;
}

@Injectable()
export class ReconciliationProcessor
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(ReconciliationProcessor.name);
  private worker?: Worker<ReconciliationJobData>;

  constructor(
    @Inject(QueueService) private readonly queueService: QueueService,
    @Inject(DbService) private readonly dbService: DbService,
  ) {}

  onModuleInit(): void {
    this.worker = new Worker<ReconciliationJobData>(
      QUEUE_NAMES.RECONCILIATION,
      async (job) => this.process(job),
      {
        connection: this.queueService.createWorkerConnection(
          `worker:${QUEUE_NAMES.RECONCILIATION}`,
        ),
        concurrency: 2,
      },
    );

    this.worker.on('failed', (job, err) => {
      this.logger.error(
        `Reconciliation job ${job?.id ?? 'unknown'} failed: ${err.message}`,
      );
    });

    this.logger.log(`Listening on queue "${QUEUE_NAMES.RECONCILIATION}"`);
  }

  async process(job: Job<ReconciliationJobData>): Promise<void> {
    // TODO: Reconcile pending CCAvenue payments against gateway status API using this.dbService.db.
    void this.dbService;
    this.logger.debug(`Processing reconciliation job ${job.id}: ${job.name}`);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
    }
  }
}
