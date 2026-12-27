import { Controller, Get, Param, Post, Req } from '@nestjs/common';
import type {
  InvitationActionResponse,
  InvitationPreview,
} from '@oneiros/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import type { RequestUser } from '../../common/guards/roles.guard';
import { requireRequestUser } from './registrations.controller';
import { RegistrationsService } from './registrations.service';

interface AuthenticatedRequest {
  user?: RequestUser;
}

@Controller('invitations')
@Roles('participant')
export class InvitationsController {
  constructor(private readonly registrationsService: RegistrationsService) {}

  @Get(':token')
  preview(
    @Req() req: AuthenticatedRequest,
    @Param('token') token: string,
  ): Promise<InvitationPreview> {
    return this.registrationsService.previewInvitation(
      requireRequestUser(req),
      token,
    );
  }

  @Post(':token/accept')
  accept(
    @Req() req: AuthenticatedRequest,
    @Param('token') token: string,
  ): Promise<InvitationActionResponse> {
    return this.registrationsService.acceptInvitation(
      requireRequestUser(req),
      token,
    );
  }

  @Post(':token/reject')
  reject(
    @Req() req: AuthenticatedRequest,
    @Param('token') token: string,
  ): Promise<InvitationActionResponse> {
    return this.registrationsService.rejectInvitation(
      requireRequestUser(req),
      token,
    );
  }
}
