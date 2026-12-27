'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  acceptInvitation,
  LifecycleApiError,
  previewInvitation,
  rejectInvitation,
} from '@/lib/registration-lifecycle-adapter';
import {
  formatInvitationExpiryDate,
  getInvitationStatusMeta,
  getTeamStatusMeta,
} from '@/lib/registration-lifecycle-utils';
import type {
  InvitationActionResponse,
  InvitationPreview,
} from '@oneiros/shared';

type PreviewState =
  | { status: 'loading' }
  | { status: 'unauthorized'; message: string }
  | { status: 'error'; code: string; message: string }
  | { status: 'ready'; preview: InvitationPreview };

export function InvitationAcceptanceView({ token }: { token: string }) {
  const [state, setState] = useState<PreviewState>({ status: 'loading' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionResult, setActionResult] =
    useState<InvitationActionResponse | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setState({ status: 'loading' });
      setActionError(null);
      try {
        const preview = await previewInvitation(token, signal);
        if (!signal?.aborted) setState({ status: 'ready', preview });
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof LifecycleApiError) {
          if (err.code === 'unauthorized' || err.code === 'forbidden') {
            setState({ status: 'unauthorized', message: err.message });
            return;
          }
          setState({ status: 'error', code: err.code, message: err.message });
          return;
        }
        setState({
          status: 'error',
          code: 'network',
          message: 'Unable to load invitation details.',
        });
      }
    },
    [token],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const handleAction = async (kind: 'accept' | 'reject') => {
    setActionError(null);
    setIsSubmitting(true);
    try {
      const result =
        kind === 'accept'
          ? await acceptInvitation(token)
          : await rejectInvitation(token);
      setActionResult(result);
    } catch (err) {
      setActionError(
        err instanceof LifecycleApiError
          ? err.message
          : `Unable to ${kind} invitation.`,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (state.status === 'loading') {
    return (
      <div
        className="mx-auto h-72 max-w-2xl animate-pulse rounded-[2rem] bg-[#efe0c8]/60"
        role="status"
        aria-label="Loading invitation"
      />
    );
  }

  if (state.status === 'unauthorized') {
    return (
      <section className="mx-auto max-w-xl rounded-[2rem] border border-[#b8532a]/25 bg-[#fffaf2] px-8 py-14 text-center">
        <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8f391b]">
          Sign-In Required
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1e2436]">
          Authenticate to view this invitation
        </h1>
        <p className="mt-3 text-sm text-[#1e2436]/75">{state.message}</p>
        <Link
          href="/events"
          className="mt-6 inline-flex rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#8f391b]"
        >
          Browse Events
        </Link>
      </section>
    );
  }

  if (state.status === 'error') {
    return (
      <section
        role="alert"
        className="mx-auto max-w-xl rounded-[2rem] border border-[#8f391b]/25 bg-[#fffaf2] px-8 py-14 text-center"
      >
        <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8f391b]">
          {state.code === 'not_found'
            ? 'Invitation Not Found'
            : 'Unable to Load Invitation'}
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1e2436]">
          {state.code === 'not_found'
            ? 'This invitation link is invalid'
            : 'Something went wrong'}
        </h1>
        <p className="mt-3 text-sm text-[#1e2436]/75">{state.message}</p>
        <Link
          href="/events"
          className="mt-6 inline-flex rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#8f391b]"
        >
          Back to Events
        </Link>
      </section>
    );
  }

  const { preview } = state;
  const effectiveStatus = actionResult?.status ?? preview.status;
  const statusMeta = getInvitationStatusMeta(effectiveStatus);
  const teamMeta = getTeamStatusMeta(actionResult?.teamStatus ?? preview.teamStatus);
  const filledSeats = actionResult?.filledSeatCount ?? preview.filledSeatCount;
  const paidSeats = actionResult?.paidSeatCount ?? preview.paidSeatCount;

  return (
    <section className="mx-auto max-w-2xl space-y-6 rounded-[2rem] border border-[#b8532a]/25 bg-[#fffaf2] p-7 shadow-[0_18px_48px_-30px_rgba(143,57,27,0.3)] sm:p-9">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8f391b]">
          Oneiros 2027 · Team Invitation
        </p>
        <span
          className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${statusMeta.className}`}
        >
          {statusMeta.label}
        </span>
      </div>

      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#1e2436]">
          {preview.event.title}
        </h1>
        <p className="mt-1 text-sm text-[#1e2436]/75">
          Invited by{' '}
          <span className="font-semibold text-[#1e2436]">
            {preview.leaderName}
          </span>
          {preview.teamName ? ` to join team “${preview.teamName}”` : ''}
        </p>
      </div>

      <dl className="grid gap-4 rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
            Team Status
          </dt>
          <dd className="mt-1 font-medium text-[#1e2436]">{teamMeta.label}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
            Seats Filled
          </dt>
          <dd className="mt-1 font-semibold tabular-nums text-[#1e2436]">
            {filledSeats} / {paidSeats ?? '—'}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
            Mixed Teams
          </dt>
          <dd className="mt-1 font-medium text-[#1e2436]">
            {preview.event.allowMixedTeams
              ? 'Allowed'
              : 'Same audience only (In-House / Outhouse)'}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
            Expires
          </dt>
          <dd className="mt-1 font-medium text-[#1e2436]">
            {formatInvitationExpiryDate(preview.expiresAt)}
          </dd>
        </div>
      </dl>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-600/25 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
        >
          {actionError}
        </div>
      )}

      {effectiveStatus === 'pending' ? (
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#b8532a]/15 pt-5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleAction('reject')}
            className="rounded-full border border-[#8f391b]/35 px-5 py-2.5 text-sm font-medium text-[#8f391b] transition hover:bg-[#efe0c8] disabled:opacity-50"
          >
            Reject Invitation
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleAction('accept')}
            className="rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#8f391b] disabled:opacity-50"
          >
            {isSubmitting ? 'Processing…' : 'Accept Invitation'}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#b8532a]/15 bg-[#efe0c8]/40 px-4 py-3 text-xs text-[#1e2436]/80">
          <span>
            {effectiveStatus === 'accepted'
              ? 'This invitation has been accepted.'
              : effectiveStatus === 'rejected'
                ? 'This invitation has been rejected.'
                : effectiveStatus === 'revoked'
                  ? 'This invitation was revoked by the team leader.'
                  : 'This invitation has expired.'}
          </span>
          <Link
            href="/dashboard"
            className="font-semibold text-[#8f391b] underline underline-offset-2"
          >
            Open Dashboard
          </Link>
        </div>
      )}
    </section>
  );
}
