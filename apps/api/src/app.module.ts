import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ZodValidationPipe } from 'nestjs-zod';
import { RolesGuard } from './common/guards/roles.guard';
import { validateEnv } from './config/env';
import { AccommodationModule } from './modules/accommodation/accommodation.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { EventsModule } from './modules/events/events.module';
import { GatepassModule } from './modules/gatepass/gatepass.module';
import { HealthModule } from './modules/health/health.module';
import { InfraModule } from './modules/infra/infra.module';
import { MapModule } from './modules/map/map.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ReferralsModule } from './modules/referrals/referrals.module';
import { RegistrationsModule } from './modules/registrations/registrations.module';
import { WifiModule } from './modules/wifi/wifi.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    InfraModule,
    HealthModule,
    AuthModule,
    EventsModule,
    RegistrationsModule,
    AccommodationModule,
    PaymentsModule,
    WifiModule,
    GatepassModule,
    MapModule,
    ReferralsModule,
    AdminModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
