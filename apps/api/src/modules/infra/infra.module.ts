import { Global, Module } from '@nestjs/common';
import { DbService } from './db.service';
import { QueueService } from './queue.service';
import { RedisService } from './redis.service';

@Global()
@Module({
  providers: [DbService, RedisService, QueueService],
  exports: [DbService, RedisService, QueueService],
})
export class InfraModule {}
