import { Controller, Get, Query } from '@nestjs/common';
import { EventQuerySchema } from '@oneiros/shared';
import { createZodDto } from 'nestjs-zod';

class EventQueryDto extends createZodDto(EventQuerySchema) {}

@Controller('events')
export class EventsController {
  @Get()
  list(@Query() query: EventQueryDto) {
    // TODO: Load published events from Postgres with Redis cache-aside.
    return {
      items: [],
      filters: query,
    };
  }
}
