'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getAudienceLabel, getRegistrationTypeLabel } from '@/components/events';
import {
  LifecycleApiError,
  listMyRegistrations,
} from '@/lib/registration-lifecycle-adapter';
import {
  getTeamStatusMeta,
  isTeamRegistrationType,
} from '@/lib/registration-lifecycle-utils';
import { formatInr, type RegistrationRecord } from '@oneiros/shared';
import { TeamInvitationsPanel } from './team-invitations-panel';

type LoadState =
  | { status: 'loading' }
  | { status: 'unauthorized'; message: string }
  | { status: 'error'; message: string }
  | { status: 'ready'; registrations: RegistrationRecord[] };

export function RegistrationLifecycleDashboard() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [reloadNonce, setReloadNonce] = useState(0);

  const load = useCallback(async (signal?: AbortSignal) => {
    setState({ status: 'loading' });
    try {
      const registrations = await listMyRegistrations(signal);
      if (!signal?.aborted) {
        setState({ status: 'ready', registrations });
      }
    } catch (err) {
      if (signal?.aborted) return;
      if (
        err instanceof LifecycleApiError &&
        (err.code === 'unauthorized' || err.code === 'forbidden')
      ) {
        setState({ status: 'unauthorized', message: err.message });
        return;
      }
      setState({
        status: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to load your registrations right now.',
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reloadNonce]);

  if (state.status === 'loading') {
    return (
      <div className="space-y-6" role="status" aria-label="Loading dashboard">
        <div className="h-32 animate-pulse rounded-[2rem] bg-[#efe0c8]/60" />
        <div className="h-56 animate-pulse rounded-3xl bg-[#fffaf2]" />
      </div>
    );
  }

  if (state.status === 'unauthorized') {
    return (
      <section className="mx-auto max-w-xl rounded-[2rem] border border-[#b8532a]/25 bg-gradient-to-b from-[#fffaf2] to-[#efe0c8]/55 px-8 py-14 text-center">
        <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8f391b]">
          Sign-In Required
        </p>
        <h1 className="mt-3 font-serif text-3xl font-semibold text-[#1e2436]">
          Participant Dashboard
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#1e2436]/75">
          {state.message} Official participant authentication is required to
          view registrations and manage team invitations.
        </p>
        <Link
          href="/events"
          className="mt-6 inline-flex items-center rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#8f391b]"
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
        className="mx-auto max-w-xl rounded-3xl border border-[#8f391b]/25 bg-[#fffaf2] px-8 py-14 text-center"
      >
        <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8f391b]">
          Unable to Load
        </p>
        <h1 className="mt-2 font-serif text-2xl font-semibold text-[#1e2436]">
          Could not load your registrations
        </h1>
        <p className="mt-2 text-sm text-[#1e2436]/75">{state.message}</p>
        <button
          type="button"
          onClick={() => setReloadNonce((n) => n + 1)}
          className="mt-6 rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#8f391b]"
        >
          Try again
        </button>
      </section>
    );
  }

  const { registrations } = state;

  return (
    <div className="space-y-8">
      <header className="rounded-[2rem] border border-[#b8532a]/25 bg-gradient-to-br from-[#efe0c8] via-[#f7ecdb] to-[#fbf4e9] p-8">
        <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8f391b]">
          Oneiros 2027 · Participant Portal
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#1e2436] sm:text-4xl">
          My Registrations &amp; Teams
        </h1>
        <p className="mt-2 text-sm text-[#1e2436]/75">
          Track payment status, paid vs. filled seats, team completion, and
          email-specific invitations.
        </p>
      </header>

      {registrations.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-[#b8532a]/30 bg-[#fffaf2] px-6 py-14 text-center">
          <h2 className="font-serif text-2xl font-semibold text-[#1e2436]">
            No registrations yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#1e2436]/70">
            Browse Oneiros 2027 events to create a solo or team registration.
          </p>
          <Link
            href="/events"
            className="mt-5 inline-flex rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#8f391b]"
          >
            Browse Events
          </Link>
        </section>
      ) : (
        <div className="space-y-6">
          {registrations.map((reg) => {
            const isTeam = isTeamRegistrationType(reg.event.registrationType);
            const teamMeta = getTeamStatusMeta(reg.teamStatus);

            return (
              <article
                key={reg.id}
                className="space-y-5 rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] p-6 sm:p-7"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8f391b]">
                      {getRegistrationTypeLabel(reg.event.registrationType)} ·{' '}
                      {getAudienceLabel(reg.audienceType)}
                    </p>
                    <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1e2436]">
                      <Link
                        href={`/events/${reg.event.slug}`}
                        className="hover:text-[#8f391b]"
                      >
                        {reg.event.title}
                      </Link>
                    </h2>
                    {reg.teamName && (
                      <p className="mt-0.5 text-sm font-medium text-[#8f391b]">
                        Team: {reg.teamName}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#1e2436]/15 bg-[#fbf4e9] px-2.5 py-0.5 text-[11px] font-medium text-[#1e2436]/80">
                      {reg.isLeader ? 'Team Leader' : 'Member'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-semibold ${teamMeta.className}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${teamMeta.dotClassName}`}
                        aria-hidden="true"
                      />
                      {teamMeta.label}
                    </span>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-4 rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-4 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-[#8f391b]/80">Payment Status</dt>
                    <dd className="mt-0.5 font-semibold text-[#1e2436]">
                      {reg.isConfirmed ? 'Confirmed' : 'Pending Payment'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#8f391b]/80">Paid Seats</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-[#1e2436]">
                      {reg.paidSeatCount ?? 'Not paid yet'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#8f391b]/80">Filled Seats</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-[#1e2436]">
                      {reg.filledSeatCount} / {reg.intendedTeamSize}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#8f391b]/80">Fee</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-[#1e2436]">
                      {formatInr(reg.amountPaise)}
                    </dd>
                  </div>
                </dl>

                {reg.teamStatus === 'pending_payment' && (
                  <p
                    className="rounded-xl border border-amber-800/20 bg-amber-50/75 px-4 py-2.5 text-xs text-amber-950"
                    role="note"
                  >
                    Payment integration is pending. Teammate invitations will
                    unlock once payment is verified.
                  </p>
                )}

                {/* Current accepted roster */}
                <ul className="divide-y divide-[#b8532a]/12 overflow-hidden rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/60">
                  {reg.members.map((member) => (
                    <li
                      key={member.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[#1e2436]">
                          {member.name}
                        </span>{' '}
                        <span className="text-[#1e2436]/60">
                          ({member.email})
                        </span>
                      </div>
                      <span className="rounded-full bg-[#efe0c8] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#8f391b]">
                        {member.isLeader ? 'Leader' : 'Member'}
                      </span>
                    </li>
                  ))}
                </ul>

                {isTeam && reg.isLeader && reg.paidSeatCount !== null && (
                  <TeamInvitationsPanel registration={reg} />
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
