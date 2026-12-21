import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker, type Job } from 'bullmq';
import {
  QUEUE_NAMES,
  QueueService,
} from '../../modules/infra/queue.service';

export interface EmailJobData {
  to: string;
  subject: string;
  template: 'otp' | 'registration_confirmed' | 'payment_verified' | 'generic';
  payload: Record<string, unknown>;
}

@Injectable()
export class EmailProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailProcessor.name);
  private worker?: Worker<EmailJobData>;

  constructor(
    @Inject(QueueService) private readonly queueService: QueueService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    this.worker = new Worker<EmailJobData>(
      QUEUE_NAMES.EMAIL,
      async (job) => this.process(job),
      {
        connection: this.queueService.createWorkerConnection(
          `worker:${QUEUE_NAMES.EMAIL}`,
        ),
        concurrency: 5,
      },
    );

    this.worker.on('failed', (job, err) => {
      this.logger.error(
        `Email job ${job?.id ?? 'unknown'} failed: ${err.message}`,
      );
    });

    this.logger.log(`Listening on queue "${QUEUE_NAMES.EMAIL}"`);
  }

  async process(job: Job<EmailJobData>): Promise<void> {
    const isProd = this.config.get<string>('NODE_ENV') === 'production';
    // TODO: Deliver via AWS SES in production or SMTP (Mailpit) in local dev.
    this.logger.debug(
      `Processing email job ${job.id} (${job.data.template}) via ${isProd ? 'SES' : 'SMTP'}`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
    }
  }
}
