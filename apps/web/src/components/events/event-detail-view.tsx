'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAudience } from '@/lib/audience-context';
import type { EventDetail } from '@/lib/events-adapter';
import { EventArtwork } from './event-artwork';
import {
  CategoryBadge,
  RegistrationModeBadges,
  TierBadge,
} from './event-badges';
import {
  formatEventSchedule,
  formatTeamSize,
  getAudienceLabel,
  getFormattedEventFee,
  getRegistrationTypeLabel,
} from './event-utils';

interface EventDetailViewProps {
  event: EventDetail;
}

export function EventDetailView({ event }: EventDetailViewProps) {
  const { audience } = useAudience();

  const isPerUserTeam = event.registrationType === 'per_user_team';
  const [memberCount, setMemberCount] = useState<number>(event.minTeamSize);

  const schedule = formatEventSchedule(event.startsAt, event.endsAt);
  const inHouseFee = getFormattedEventFee(
    event,
    'in_house',
    isPerUserTeam ? memberCount : 1,
  );
  const outhouseFee = getFormattedEventFee(
    event,
    'outhouse',
    isPerUserTeam ? memberCount : 1,
  );
  const activeFee = audience === 'in_house' ? inHouseFee : outhouseFee;

  const hasCapacity = event.capacity !== null && event.capacity > 0;
  const hasCoordinators = event.coordinators.length > 0;

  return (
    <article className="space-y-8">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="text-sm text-[#1e2436]/70">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 font-medium text-[#8f391b] transition hover:text-[#b8532a] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12.5 5l-5 5 5 5" />
              </svg>
              <span>All Events</span>
            </Link>
          </li>
          <li aria-hidden="true" className="text-[#b8532a]/40">
            /
          </li>
          <li
            className="truncate font-medium text-[#1e2436]"
            aria-current="page"
          >
            {event.title}
          </li>
        </ol>
      </nav>

      {/* Hero Banner */}
      <header className="overflow-hidden rounded-[2rem] border border-[#b8532a]/25 bg-[#fffaf2] shadow-[0_20px_54px_-32px_rgba(143,57,27,0.35)]">
        <div className="relative h-60 sm:h-80 lg:h-[22rem]">
          <EventArtwork
            title={event.title}
            category={event.category}
            tier={event.tier}
            bannerUrl={event.bannerUrl}
            className="h-full w-full"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1e2436]/70 via-[#1e2436]/15 to-transparent"
            aria-hidden="true"
          />

          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 lg:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <TierBadge tier={event.tier} />
              <CategoryBadge category={event.category} />
              <RegistrationModeBadges registrationType={event.registrationType} />
            </div>

            <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#fbf4e9] drop-shadow-sm sm:text-5xl">
              {event.title}
            </h1>
          </div>
        </div>
      </header>

      {/* Main Content Grid */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Primary Details Column */}
        <div className="space-y-8 lg:col-span-8">
          {/* Overview / Description */}
          <section
            aria-labelledby="about-heading"
            className="rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] p-6 sm:p-8"
          >
            <h2
              id="about-heading"
              className="font-serif text-2xl font-semibold tracking-tight text-[#1e2436]"
            >
              About this event
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#1e2436]/80">
              {event.description ??
                'Detailed event description has not been published yet.'}
            </p>
          </section>

          {/* Key Event Facts */}
          <section
            aria-labelledby="details-heading"
            className="rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] p-6 sm:p-8"
          >
            <h2
              id="details-heading"
              className="font-serif text-2xl font-semibold tracking-tight text-[#1e2436]"
            >
              Event Details
            </h2>

            <dl className="mt-5 grid gap-5 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-4">
                <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8f391b]">
                  Prize Pool
                </dt>
                <dd className="mt-1.5 font-serif text-2xl font-semibold tabular-nums text-[#1e2436]">
                  {event.prizePool ?? 'To be announced'}
                </dd>
              </div>

              <div className="rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-4">
                <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8f391b]">
                  Date &amp; Time
                </dt>
                <dd className="mt-1.5 text-sm font-medium text-[#1e2436]">
                  {schedule ?? 'To be announced'}
                </dd>
              </div>

              <div className="rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-4">
                <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8f391b]">
                  Venue
                </dt>
                <dd className="mt-1.5 text-sm font-medium text-[#1e2436]">
                  {event.venueName ?? 'To be announced'}
                </dd>
              </div>

              <div className="rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-4">
                <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8f391b]">
                  Team Size
                </dt>
                <dd className="mt-1.5 text-sm font-medium text-[#1e2436]">
                  {formatTeamSize(event.minTeamSize, event.maxTeamSize)}
                </dd>
              </div>

              <div className="rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-4">
                <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8f391b]">
                  Registration Type
                </dt>
                <dd className="mt-1.5 text-sm font-medium text-[#1e2436]">
                  {getRegistrationTypeLabel(event.registrationType)}
                </dd>
              </div>

              {hasCapacity && (
                <div className="rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-4">
                  <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8f391b]">
                    Capacity
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium tabular-nums text-[#1e2436]">
                    {event.registeredCount} / {event.capacity} registered
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {/* Coordinator Information — rendered only when available */}
          {hasCoordinators && (
            <section
              aria-labelledby="coordinators-heading"
              className="rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] p-6 sm:p-8"
            >
              <h2
                id="coordinators-heading"
                className="font-serif text-2xl font-semibold tracking-tight text-[#1e2436]"
              >
                Event Coordinators
              </h2>
              <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                {event.coordinators.map((coord, idx) => (
                  <li
                    key={`${coord.name}-${idx}`}
                    className="rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-4"
                  >
                    <p className="font-semibold text-[#1e2436]">{coord.name}</p>
                    {coord.phone && (
                      <p className="mt-1 text-sm text-[#1e2436]/75">
                        <a
                          href={`tel:${coord.phone}`}
                          className="transition hover:text-[#8f391b]"
                        >
                          {coord.phone}
                        </a>
                      </p>
                    )}
                    {coord.email && (
                      <p className="mt-0.5 text-sm text-[#1e2436]/75">
                        <a
                          href={`mailto:${coord.email}`}
                          className="break-all transition hover:text-[#8f391b]"
                        >
                          {coord.email}
                        </a>
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Sticky Sidebar: Fees, Rulebook & Actions */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="sticky top-6 space-y-5 rounded-3xl border border-[#b8532a]/25 bg-[#fffaf2] p-6 shadow-[0_16px_42px_-28px_rgba(143,57,27,0.35)]">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8f391b]">
                Registration Fees
              </p>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
                <span
                  className={`font-serif text-4xl font-semibold tabular-nums ${
                    activeFee.amountPaise === 0
                      ? 'text-emerald-800'
                      : 'text-[#1e2436]'
                  }`}
                >
                  {activeFee.display}
                </span>
                {activeFee.qualifier && (
                  <span className="text-xs text-[#1e2436]/65">
                    {activeFee.qualifier}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-[#1e2436]/70">
                Showing rate for{' '}
                <span className="font-semibold text-[#8f391b]">
                  {getAudienceLabel(audience)}
                </span>
              </p>
            </div>

            {/* Interactive Team Size Estimator for per-user team events */}
            {isPerUserTeam && event.maxTeamSize > event.minTeamSize && (
              <div className="rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9] p-4">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="team-size-estimator"
                    className="text-xs font-semibold text-[#1e2436]"
                  >
                    Estimate for team size
                  </label>
                  <span className="rounded-full bg-[#efe0c8] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#8f391b]">
                    {memberCount} members
                  </span>
                </div>
                <input
                  id="team-size-estimator"
                  type="range"
                  min={event.minTeamSize}
                  max={event.maxTeamSize}
                  step={1}
                  value={memberCount}
                  onChange={(e) => setMemberCount(Number(e.target.value))}
                  className="mt-3 w-full accent-[#b8532a]"
                />
                <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[#1e2436]/55">
                  <span>{event.minTeamSize}</span>
                  <span>{event.maxTeamSize}</span>
                </div>
              </div>
            )}

            {/* Full In-House vs Outhouse comparison */}
            <div className="space-y-2.5 border-t border-[#b8532a]/15 pt-4 text-sm">
              <div
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 transition ${
                  audience === 'in_house'
                    ? 'border border-[#b8532a]/35 bg-[#efe0c8]/70 font-semibold text-[#1e2436]'
                    : 'bg-[#fbf4e9]/70 text-[#1e2436]/75'
                }`}
              >
                <span>In-House (MUJ)</span>
                <span className="tabular-nums">{inHouseFee.display}</span>
              </div>

              <div
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 transition ${
                  audience === 'outhouse'
                    ? 'border border-[#b8532a]/35 bg-[#efe0c8]/70 font-semibold text-[#1e2436]'
                    : 'bg-[#fbf4e9]/70 text-[#1e2436]/75'
                }`}
              >
                <span>Outhouse (External)</span>
                <span className="tabular-nums">{outhouseFee.display}</span>
              </div>
            </div>

            {/* External ticket link (if configured in schema) */}
            {event.externalTicketUrl && (
              <a
                href={event.externalTicketUrl}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#b8532a] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#8f391b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
              >
                <span>External Registration</span>
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M11 4h5v5" />
                  <path d="M16 4l-7 7" />
                  <path d="M14 11v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4" />
                </svg>
              </a>
            )}

            {/* Rulebook Download */}
            {event.rulebookUrl ? (
              <a
                href={event.rulebookUrl}
                target="_blank"
                rel="noreferrer"
                download
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#b8532a]/40 bg-[#fbf4e9] px-5 py-2.5 text-sm font-medium text-[#8f391b] transition hover:bg-[#efe0c8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M10 3v9" />
                  <path d="M6.5 8.5L10 12l3.5-3.5" />
                  <path d="M4 15.5h12" />
                </svg>
                <span>Download Rulebook</span>
              </a>
            ) : (
              <div className="flex items-center justify-center gap-2 rounded-full border border-dashed border-[#b8532a]/30 bg-[#fbf4e9]/60 px-5 py-2.5 text-xs font-medium text-[#1e2436]/60">
                <span>Rulebook not yet published</span>
              </div>
            )}

            {/* Honest registration CTA & status (no fake registration flow) */}
            {!event.externalTicketUrl && (
              <div className="space-y-3">
                <Link
                  href={`/events/${event.slug}/register`}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#b8532a] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#8f391b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
                >
                  <span>Registration Preview</span>
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 10h12" />
                    <path d="M11 5l5 5-5 5" />
                  </svg>
                </Link>
                <p className="rounded-2xl border border-[#b8532a]/15 bg-[#efe0c8]/40 px-4 py-3 text-center text-xs leading-relaxed text-[#1e2436]/75">
                  Online registration will open once official authentication and
                  payment integration are enabled.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </article>
  );
}
