'use client';

import Link from 'next/link';
import type { EventDetail } from '@/lib/events-adapter';
import { EventArtwork } from './event-artwork';
import {
  CategoryBadge,
  RegistrationModeBadges,
  TierBadge,
} from './event-badges';
import { EventPriceDisplay } from './event-price-display';
import { formatEventSchedule, formatTeamSizeCompact } from './event-utils';

interface MajorEventSpotlightProps {
  event: EventDetail;
  index: number;
}

export function MajorEventSpotlight({ event, index }: MajorEventSpotlightProps) {
  const isReversed = index % 2 === 1;
  const schedule = formatEventSchedule(event.startsAt, event.endsAt);

  return (
    <article className="group relative overflow-hidden rounded-3xl border border-[#b8532a]/25 bg-[#fffaf2] shadow-[0_18px_48px_-28px_rgba(143,57,27,0.35)] transition duration-300 hover:-translate-y-0.5 hover:border-[#b8532a]/45 hover:shadow-[0_24px_60px_-28px_rgba(143,57,27,0.45)]">
      <div className="grid lg:grid-cols-12">
        {/* Flagship artwork column */}
        <div
          className={`relative min-h-[240px] lg:col-span-6 lg:min-h-[340px] ${
            isReversed ? 'lg:order-2' : ''
          }`}
        >
          <EventArtwork
            title={event.title}
            category={event.category}
            tier={event.tier}
            bannerUrl={event.bannerUrl}
            className="h-full w-full transition duration-500 group-hover:scale-[1.02]"
          />

          {/* Flagship editorial index stamp */}
          <div
            className="pointer-events-none absolute right-4 bottom-4 rounded-full border border-[#fbf4e9]/30 bg-[#1e2436]/55 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#fbf4e9] backdrop-blur-sm"
            aria-hidden="true"
          >
            Spotlight {String(index + 1).padStart(2, '0')}
          </div>
        </div>

        {/* Editorial content column */}
        <div
          className={`flex flex-col justify-between p-6 sm:p-8 lg:col-span-6 lg:p-10 ${
            isReversed ? 'lg:order-1' : ''
          }`}
        >
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <TierBadge tier={event.tier} />
              <CategoryBadge category={event.category} />
              <RegistrationModeBadges registrationType={event.registrationType} />
            </div>

            <h3 className="mt-5 font-serif text-3xl font-semibold tracking-tight text-[#1e2436] sm:text-4xl">
              <Link
                href={`/events/${event.slug}`}
                className="transition hover:text-[#8f391b] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8f391b]"
              >
                {event.title}
              </Link>
            </h3>

            {event.description && (
              <p className="mt-3 max-w-xl text-base leading-relaxed text-[#1e2436]/75">
                {event.description}
              </p>
            )}

            {/* Structured metadata strip */}
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[#b8532a]/15 pt-5 text-sm sm:grid-cols-3">
              {event.prizePool && (
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8f391b]/80">
                    Prize Pool
                  </dt>
                  <dd className="mt-1 font-semibold tabular-nums text-[#1e2436]">
                    {event.prizePool}
                  </dd>
                </div>
              )}

              <div>
                <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8f391b]/80">
                  Team Format
                </dt>
                <dd className="mt-1 font-medium text-[#1e2436]">
                  {formatTeamSizeCompact(event.minTeamSize, event.maxTeamSize)}
                </dd>
              </div>

              {event.venueName && (
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8f391b]/80">
                    Venue
                  </dt>
                  <dd className="mt-1 font-medium text-[#1e2436]">
                    {event.venueName}
                  </dd>
                </div>
              )}

              {schedule && (
                <div className="col-span-2 sm:col-span-3">
                  <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8f391b]/80">
                    Schedule
                  </dt>
                  <dd className="mt-1 font-medium text-[#1e2436]">{schedule}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-[#b8532a]/15 pt-5">
            <EventPriceDisplay event={event} size="lg" showAudienceLabel />

            <Link
              href={`/events/${event.slug}`}
              className="inline-flex items-center gap-2 rounded-full bg-[#b8532a] px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#8f391b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
            >
              <span>Explore Event</span>
              <svg
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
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
          </div>
        </div>
      </div>
    </article>
  );
}
