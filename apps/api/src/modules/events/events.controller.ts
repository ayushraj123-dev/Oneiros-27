import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  EventQuerySchema,
  type EventDetail,
  type EventListResponse,
} from '@oneiros/shared';
import { createZodDto } from 'nestjs-zod';
import { EventsService } from './events.service';

class EventQueryDto extends createZodDto(EventQuerySchema) {}

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  list(@Query() query: EventQueryDto): Promise<EventListResponse> {
    return this.eventsService.list(query);
  }

  @Get(':slug')
  getBySlug(@Param('slug') slug: string): Promise<EventDetail> {
    return this.eventsService.getBySlug(slug);
  }
}
