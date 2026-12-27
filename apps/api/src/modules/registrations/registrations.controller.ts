import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import {
  CreateInvitationSchema,
  CreateRegistrationSchema,
  UpdateRegistrationTeamSchema,
  type CreateInvitationResponse,
  type InvitationSummary,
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
class CreateInvitationDto extends createZodDto(CreateInvitationSchema) {}

interface AuthenticatedRequest {
  user?: RequestUser;
}

export function requireRequestUser(req: AuthenticatedRequest): RequestUser {
  const user = req.user;
  if (!user || !user.id || !user.email || !user.audienceType) {
    throw new UnauthorizedException('Authentication required');
  }
  return user;
}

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

  @Post(':id/invitations')
  createInvitation(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateInvitationDto,
  ): Promise<CreateInvitationResponse> {
    return this.registrationsService.createInvitation(
      requireRequestUser(req),
      id,
      body,
    );
  }

  @Get(':id/invitations')
  listInvitations(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<InvitationSummary[]> {
    return this.registrationsService.listInvitations(
      requireRequestUser(req),
      id,
    );
  }

  @Delete(':id/invitations/:inviteId')
  revokeInvitation(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('inviteId', ParseUUIDPipe) inviteId: string,
  ): Promise<InvitationSummary> {
    return this.registrationsService.revokeInvitation(
      requireRequestUser(req),
      id,
      inviteId,
    );
  }
}
