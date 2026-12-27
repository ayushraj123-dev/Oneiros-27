'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  createInvitation,
  LifecycleApiError,
  listInvitations,
  revokeInvitation,
} from '@/lib/registration-lifecycle-adapter';
import {
  computeRemainingInvitationCapacity,
  formatInvitationExpiryDate,
  getInvitationStatusMeta,
} from '@/lib/registration-lifecycle-utils';
import type { InvitationSummary, RegistrationRecord } from '@oneiros/shared';

interface TeamInvitationsPanelProps {
  registration: RegistrationRecord;
}

export function TeamInvitationsPanel({
  registration,
}: TeamInvitationsPanelProps) {
  const [invitations, setInvitations] = useState<InvitationSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Ephemeral one-time invite link returned by POST (never persisted or reconstructed)
  const [oneTimeLink, setOneTimeLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);
    try {
      const rows = await listInvitations(registration.id, signal);
      if (!signal?.aborted) setInvitations(rows);
    } catch (err) {
      if (signal?.aborted) return;
      setError(
        err instanceof LifecycleApiError
          ? err.message
          : 'Unable to load invitations.',
      );
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, [registration.id]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const remainingCapacity = computeRemainingInvitationCapacity(
    registration.paidSeatCount,
    registration.filledSeatCount,
    invitations,
  );
  const canInvite =
    registration.teamStatus === 'forming' &&
    registration.paidSeatCount !== null &&
    remainingCapacity > 0;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOneTimeLink(null);
    setCopied(false);

    if (!email.trim()) return;

    setIsCreating(true);
    try {
      const created = await createInvitation(registration.id, {
        invitedEmail: email.trim().toLowerCase(),
      });
      const origin =
        typeof window !== 'undefined' ? window.location.origin : '';
      setOneTimeLink(`${origin}${created.invitePath}`);
      setEmail('');
      setInvitations((prev) => [
        {
          id: created.id,
          registrationId: created.registrationId,
          eventId: created.eventId,
          invitedEmail: created.invitedEmail,
          status: created.status,
          expiresAt: created.expiresAt,
          respondedAt: created.respondedAt,
          createdAt: created.createdAt,
        },
        ...prev,
      ]);
    } catch (err) {
      setError(
        err instanceof LifecycleApiError
          ? err.message
          : 'Unable to create invitation.',
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleRevoke = async (inviteId: string) => {
    setError(null);
    setRevokingId(inviteId);
    try {
      const updated = await revokeInvitation(registration.id, inviteId);
      setInvitations((prev) =>
        prev.map((inv) => (inv.id === inviteId ? updated : inv)),
      );
    } catch (err) {
      setError(
        err instanceof LifecycleApiError
          ? err.message
          : 'Unable to revoke invitation.',
      );
    } finally {
      setRevokingId(null);
    }
  };

  const handleCopy = async () => {
    if (!oneTimeLink) return;
    try {
      await navigator.clipboard.writeText(oneTimeLink);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4 border-t border-[#b8532a]/15 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold tracking-[0.12em] uppercase text-[#8f391b]">
          Team Invitations
        </h4>
        <span className="rounded-full bg-[#efe0c8] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#8f391b]">
          {remainingCapacity} invitation{' '}
          {remainingCapacity === 1 ? 'slot' : 'slots'} remaining
        </span>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-600/25 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800"
        >
          {error}
        </p>
      )}

      {/* One-time raw invitation link banner */}
      {oneTimeLink && (
        <div
          className="space-y-2 rounded-2xl border border-emerald-800/25 bg-emerald-50/90 p-4 text-xs text-emerald-950"
          role="status"
        >
          <p className="font-semibold">
            Invitation created — copy this link now
          </p>
          <p className="text-emerald-900/80">
            For security, this link is shown only once and is not stored. Share
            it only with the invited teammate.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg border border-emerald-800/20 bg-white px-2.5 py-1.5 font-mono text-[11px]">
              {oneTimeLink}
            </code>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="rounded-full bg-emerald-800 px-3.5 py-1.5 font-semibold text-white transition hover:bg-emerald-900"
            >
              {copied ? 'Copied' : 'Copy Link'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOneTimeLink(null);
                setCopied(false);
              }}
              className="rounded-full border border-emerald-800/30 px-3 py-1.5 font-medium text-emerald-900 hover:bg-emerald-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Invite form */}
      {registration.teamStatus === 'forming' && (
        <form onSubmit={(e) => void handleCreate(e)} className="flex flex-wrap gap-2">
          <label htmlFor={`invite-email-${registration.id}`} className="sr-only">
            Teammate email address
          </label>
          <input
            id={`invite-email-${registration.id}`}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={!canInvite || isCreating}
            placeholder="teammate@example.com"
            className="min-w-[220px] flex-1 rounded-full border border-[#b8532a]/25 bg-white px-4 py-2 text-sm text-[#1e2436] placeholder:text-[#1e2436]/40 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!canInvite || isCreating}
            className="rounded-full bg-[#b8532a] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#8f391b] disabled:opacity-45"
          >
            {isCreating ? 'Creating…' : 'Send Invite'}
          </button>
        </form>
      )}

      {/* Invitation list */}
      {isLoading ? (
        <p className="text-xs text-[#1e2436]/60">Loading invitations…</p>
      ) : invitations.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#b8532a]/25 bg-[#fbf4e9]/60 px-4 py-3 text-xs text-[#1e2436]/65">
          No invitations sent yet.
        </p>
      ) : (
        <ul className="divide-y divide-[#b8532a]/12 overflow-hidden rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/75">
          {invitations.map((inv) => {
            const meta = getInvitationStatusMeta(inv.status);
            return (
              <li
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#1e2436]">
                    {inv.invitedEmail}
                  </p>
                  <p className="text-[11px] text-[#1e2436]/55">
                    Expires {formatInvitationExpiryDate(inv.expiresAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                  >
                    {meta.label}
                  </span>
                  {inv.status === 'pending' && (
                    <button
                      type="button"
                      disabled={revokingId === inv.id}
                      onClick={() => void handleRevoke(inv.id)}
                      className="rounded-full border border-[#8f391b]/30 px-2.5 py-0.5 text-[11px] font-medium text-[#8f391b] transition hover:bg-[#efe0c8] disabled:opacity-45"
                    >
                      {revokingId === inv.id ? 'Revoking…' : 'Revoke'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
