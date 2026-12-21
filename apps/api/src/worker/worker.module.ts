import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from '../config/env';
import { InfraModule } from '../modules/infra/infra.module';
import { CaOutboxProcessor } from './processors/ca-outbox.processor';
import { EmailProcessor } from './processors/email.processor';
import { ReconciliationProcessor } from './processors/reconciliation.processor';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    InfraModule,
  ],
  providers: [ReconciliationProcessor, EmailProcessor, CaOutboxProcessor],
})
export class WorkerModule {}
