import 'reflect-metadata';
import cookie from '@fastify/cookie';
import formbody from '@fastify/formbody';
import helmet from '@fastify/helmet';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      logger: true,
      trustProxy: true, // Behind DigitalOcean Load Balancer
    }),
  );

  const config = app.get(ConfigService);
  const port = config.get<number>('PORT', 4000);
  const corsOrigin = config.get<string>('CORS_ORIGIN', 'http://localhost:3000');

  app.setGlobalPrefix('v1');
  app.enableShutdownHooks();
  app.enableCors({
    origin: corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  });

  await app.register(helmet);
  await app.register(cookie as unknown as Parameters<typeof app.register>[0]);
  // Required for CCAvenue POST callbacks (application/x-www-form-urlencoded)
  await app.register(formbody);

  await app.listen(port, '0.0.0.0');
  Logger.log(`Oneiros 2027 API listening on http://0.0.0.0:${port}/v1`, 'Bootstrap');
}

void bootstrap();
