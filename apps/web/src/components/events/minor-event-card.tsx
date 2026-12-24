'use client';

import Link from 'next/link';
import type { EventSummary } from '@/lib/events-adapter';
import { EventArtwork } from './event-artwork';
import {
  CategoryBadge,
  RegistrationModeBadges,
  TierBadge,
} from './event-badges';
import { EventPriceDisplay } from './event-price-display';
import { formatTeamSizeCompact } from './event-utils';

interface MinorEventCardProps {
  event: EventSummary;
}

export function MinorEventCard({ event }: MinorEventCardProps) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#b8532a]/20 bg-[#fffaf2] shadow-[0_10px_30px_-20px_rgba(143,57,27,0.28)] transition duration-300 hover:-translate-y-0.5 hover:border-[#b8532a]/40 hover:shadow-[0_16px_38px_-20px_rgba(143,57,27,0.38)]">
      <Link
        href={`/events/${event.slug}`}
        className="relative block aspect-[16/9] overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#8f391b]"
        tabIndex={-1}
        aria-hidden="true"
      >
        <EventArtwork
          title={event.title}
          category={event.category}
          tier={event.tier}
          bannerUrl={event.bannerUrl}
          className="h-full w-full transition duration-500 group-hover:scale-[1.03]"
        />
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <TierBadge tier={event.tier} />
          <CategoryBadge category={event.category} />
        </div>

        <h3 className="mt-3.5 font-serif text-xl font-semibold leading-snug tracking-tight text-[#1e2436]">
          <Link
            href={`/events/${event.slug}`}
            className="transition hover:text-[#8f391b] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
          >
            {event.title}
          </Link>
        </h3>

        {event.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#1e2436]/75">
            {event.description}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <RegistrationModeBadges registrationType={event.registrationType} />
        </div>

        <dl className="mt-4 space-y-1.5 border-t border-[#b8532a]/12 pt-3.5 text-xs text-[#1e2436]/75">
          {event.venueName && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#8f391b]/80">Venue</dt>
              <dd className="truncate font-medium text-[#1e2436]">
                {event.venueName}
              </dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[#8f391b]/80">Format</dt>
            <dd className="font-medium text-[#1e2436]">
              {formatTeamSizeCompact(event.minTeamSize, event.maxTeamSize)}
            </dd>
          </div>
          {event.prizePool && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#8f391b]/80">Prize Pool</dt>
              <dd className="font-semibold tabular-nums text-[#1e2436]">
                {event.prizePool}
              </dd>
            </div>
          )}
        </dl>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-[#b8532a]/15 pt-4">
          <EventPriceDisplay event={event} size="sm" showAudienceLabel />

          <Link
            href={`/events/${event.slug}`}
            className="inline-flex items-center gap-1 rounded-full border border-[#b8532a]/35 px-3.5 py-1.5 text-xs font-semibold text-[#8f391b] transition hover:bg-[#efe0c8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
          >
            <span>Details</span>
            <svg
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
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
    </article>
  );
}
