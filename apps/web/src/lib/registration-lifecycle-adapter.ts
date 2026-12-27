import {
  CreateInvitationResponseSchema,
  CreateInvitationSchema,
  CreateRegistrationSchema,
  InvitationActionResponseSchema,
  InvitationPreviewSchema,
  InvitationSummarySchema,
  RegistrationRecordSchema,
  UpdateRegistrationTeamSchema,
  type CreateInvitationInput,
  type CreateInvitationResponse,
  type CreateRegistrationInput,
  type InvitationActionResponse,
  type InvitationPreview,
  type InvitationSummary,
  type RegistrationRecord,
  type UpdateRegistrationTeamInput,
} from '@oneiros/shared';
import { z } from 'zod';
import { ApiError, apiFetch } from './api';

export type LifecycleErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'bad_request'
  | 'invalid_response'
  | 'network';

export class LifecycleApiError extends Error {
  readonly code: LifecycleErrorCode;
  readonly status?: number;

  constructor(code: LifecycleErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'LifecycleApiError';
    this.code = code;
    this.status = status;
  }
}

function mapError(err: unknown, fallback: string): LifecycleApiError {
  if (err instanceof LifecycleApiError) return err;

  if (err instanceof ApiError) {
    const message = err.detail || fallback;
    if (err.status === 401) {
      return new LifecycleApiError('unauthorized', message, 401);
    }
    if (err.status === 403) {
      return new LifecycleApiError('forbidden', message, 403);
    }
    if (err.status === 404) {
      return new LifecycleApiError('not_found', message, 404);
    }
    if (err.status === 409) {
      return new LifecycleApiError('conflict', message, 409);
    }
    if (err.status === 400) {
      return new LifecycleApiError('bad_request', message, 400);
    }
    return new LifecycleApiError(
      'network',
      `${fallback} (HTTP ${err.status}).`,
      err.status,
    );
  }

  return new LifecycleApiError('network', fallback);
}

const RegistrationListSchema = z.array(RegistrationRecordSchema);
const InvitationListSchema = z.array(InvitationSummarySchema);

export async function createRegistration(
  input: CreateRegistrationInput,
): Promise<RegistrationRecord> {
  const validInput = CreateRegistrationSchema.safeParse(input);
  if (!validInput.success) {
    throw new LifecycleApiError(
      'bad_request',
      'Please check your team name and intended team size before submitting.',
    );
  }

  try {
    const raw = await apiFetch<unknown>('/registrations', {
      method: 'POST',
      body: JSON.stringify(validInput.data),
    });
    const parsed = RegistrationRecordSchema.safeParse(raw);
    if (!parsed.success) {
      throw new LifecycleApiError(
        'invalid_response',
        'Received an unexpected response format from the registration API.',
      );
    }
    return parsed.data;
  } catch (err) {
    throw mapError(err, 'Unable to create registration. Please try again.');
  }
}

export async function listMyRegistrations(
  signal?: AbortSignal,
): Promise<RegistrationRecord[]> {
  try {
    const raw = await apiFetch<unknown>('/registrations/me', { signal });
    const parsed = RegistrationListSchema.safeParse(raw);
    if (!parsed.success) {
      throw new LifecycleApiError(
        'invalid_response',
        'Received an unexpected response format from the registrations API.',
      );
    }
    return parsed.data;
  } catch (err) {
    throw mapError(err, 'Unable to load your registrations right now.');
  }
}

export async function getRegistrationById(
  id: string,
  signal?: AbortSignal,
): Promise<RegistrationRecord> {
  try {
    const raw = await apiFetch<unknown>(
      `/registrations/${encodeURIComponent(id)}`,
      { signal },
    );
    const parsed = RegistrationRecordSchema.safeParse(raw);
    if (!parsed.success) {
      throw new LifecycleApiError(
        'invalid_response',
        'Received an unexpected registration response format.',
      );
    }
    return parsed.data;
  } catch (err) {
    throw mapError(err, 'Unable to load registration details.');
  }
}

export async function updateRegistrationTeam(
  id: string,
  input: UpdateRegistrationTeamInput,
): Promise<RegistrationRecord> {
  const validInput = UpdateRegistrationTeamSchema.safeParse(input);
  if (!validInput.success) {
    throw new LifecycleApiError(
      'bad_request',
      'Please check your team name and intended team size.',
    );
  }

  try {
    const raw = await apiFetch<unknown>(
      `/registrations/${encodeURIComponent(id)}/team`,
      {
        method: 'PATCH',
        body: JSON.stringify(validInput.data),
      },
    );
    const parsed = RegistrationRecordSchema.safeParse(raw);
    if (!parsed.success) {
      throw new LifecycleApiError(
        'invalid_response',
        'Received an unexpected response after updating the team.',
      );
    }
    return parsed.data;
  } catch (err) {
    throw mapError(err, 'Unable to update team registration.');
  }
}

export async function createInvitation(
  registrationId: string,
  input: CreateInvitationInput,
): Promise<CreateInvitationResponse> {
  const validInput = CreateInvitationSchema.safeParse(input);
  if (!validInput.success) {
    throw new LifecycleApiError(
      'bad_request',
      'Please enter a valid teammate email address.',
    );
  }

  try {
    const raw = await apiFetch<unknown>(
      `/registrations/${encodeURIComponent(registrationId)}/invitations`,
      {
        method: 'POST',
        body: JSON.stringify(validInput.data),
      },
    );
    const parsed = CreateInvitationResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new LifecycleApiError(
        'invalid_response',
        'Received an unexpected invitation response format.',
      );
    }
    return parsed.data;
  } catch (err) {
    throw mapError(err, 'Unable to create invitation right now.');
  }
}

export async function listInvitations(
  registrationId: string,
  signal?: AbortSignal,
): Promise<InvitationSummary[]> {
  try {
    const raw = await apiFetch<unknown>(
      `/registrations/${encodeURIComponent(registrationId)}/invitations`,
      { signal },
    );
    const parsed = InvitationListSchema.safeParse(raw);
    if (!parsed.success) {
      throw new LifecycleApiError(
        'invalid_response',
        'Received an unexpected invitations list format.',
      );
    }
    return parsed.data;
  } catch (err) {
    throw mapError(err, 'Unable to load invitations.');
  }
}

export async function revokeInvitation(
  registrationId: string,
  inviteId: string,
): Promise<InvitationSummary> {
  try {
    const raw = await apiFetch<unknown>(
      `/registrations/${encodeURIComponent(registrationId)}/invitations/${encodeURIComponent(inviteId)}`,
      { method: 'DELETE' },
    );
    const parsed = InvitationSummarySchema.safeParse(raw);
    if (!parsed.success) {
      throw new LifecycleApiError(
        'invalid_response',
        'Received an unexpected response after revoking the invitation.',
      );
    }
    return parsed.data;
  } catch (err) {
    throw mapError(err, 'Unable to revoke invitation.');
  }
}

export async function previewInvitation(
  token: string,
  signal?: AbortSignal,
): Promise<InvitationPreview> {
  try {
    const raw = await apiFetch<unknown>(
      `/invitations/${encodeURIComponent(token)}`,
      { signal },
    );
    const parsed = InvitationPreviewSchema.safeParse(raw);
    if (!parsed.success) {
      throw new LifecycleApiError(
        'invalid_response',
        'Received an unexpected invitation preview format.',
      );
    }
    return parsed.data;
  } catch (err) {
    throw mapError(err, 'Unable to load invitation details.');
  }
}

export async function acceptInvitation(
  token: string,
): Promise<InvitationActionResponse> {
  try {
    const raw = await apiFetch<unknown>(
      `/invitations/${encodeURIComponent(token)}/accept`,
      { method: 'POST' },
    );
    const parsed = InvitationActionResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new LifecycleApiError(
        'invalid_response',
        'Received an unexpected response while accepting the invitation.',
      );
    }
    return parsed.data;
  } catch (err) {
    throw mapError(err, 'Unable to accept invitation.');
  }
}

export async function rejectInvitation(
  token: string,
): Promise<InvitationActionResponse> {
  try {
    const raw = await apiFetch<unknown>(
      `/invitations/${encodeURIComponent(token)}/reject`,
      { method: 'POST' },
    );
    const parsed = InvitationActionResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new LifecycleApiError(
        'invalid_response',
        'Received an unexpected response while rejecting the invitation.',
      );
    }
    return parsed.data;
  } catch (err) {
    throw mapError(err, 'Unable to reject invitation.');
  }
}
