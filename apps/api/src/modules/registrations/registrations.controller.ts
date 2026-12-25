import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import {
  CreateRegistrationSchema,
  UpdateRegistrationTeamSchema,
  type RegistrationRecord,
} from '@oneiros/shared';
import { createZodDto } from 'nestjs-zod';
import { Roles } from '../../common/decorators/roles.decorator';
import type { RequestUser } from '../../common/guards/roles.guard';
import { RegistrationsService } from './registrations.service';

class CreateRegistrationDto extends createZodDto(CreateRegistrationSchema) {}
class UpdateRegistrationTeamDto extends createZodDto(
  UpdateRegistrationTeamSchema,
) {}

interface AuthenticatedRequest {
  user?: RequestUser;
}

function requireRequestUser(req: AuthenticatedRequest): RequestUser {
  const user = req.user;
  if (!user || !user.id || !user.email || !user.audienceType) {
    throw new UnauthorizedException('Authentication required');
  }
  return user;
}

/**
 * Participant registration endpoints.
 *
 * Fail-closed security:
 * - `@Roles(...)` triggers the global `RolesGuard`, rejecting any request
 *   without an authenticated `request.user`.
 * - `requireRequestUser(req)` enforces actor identity comes strictly from
 *   the authenticated request context, never from the request body.
 * - `AuthModule` is responsible for populating `request.user` once implemented.
 */
@Controller('registrations')
@Roles('participant')
export class RegistrationsController {
  constructor(private readonly registrationsService: RegistrationsService) {}

  @Post()
  create(
    @Req() req: AuthenticatedRequest,
    @Body() body: CreateRegistrationDto,
  ): Promise<RegistrationRecord> {
    return this.registrationsService.create(requireRequestUser(req), body);
  }

  @Get('me')
  listMine(@Req() req: AuthenticatedRequest): Promise<RegistrationRecord[]> {
    return this.registrationsService.listForUser(requireRequestUser(req));
  }

  @Get(':id')
  getById(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RegistrationRecord> {
    return this.registrationsService.getByIdForUser(
      requireRequestUser(req),
      id,
    );
  }

  @Patch(':id/team')
  updateTeam(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateRegistrationTeamDto,
  ): Promise<RegistrationRecord> {
    return this.registrationsService.updateTeam(
      requireRequestUser(req),
      id,
      body,
    );
  }
}
