'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAudience } from '@/lib/audience-context';
import {
  filterEvents,
  getEvents,
  type EventSummary,
} from '@/lib/events-adapter';
import { EventsEmptyState } from './events-empty-state';
import {
  EventsFilters,
  type CategoryFilter,
  type ModeFilter,
  type PricingFilter,
} from './events-filters';
import { getAudienceLabel } from './event-utils';
import { MajorEventSpotlight } from './major-event-spotlight';
import { MinorEventCard } from './minor-event-card';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; events: EventSummary[] };

function EventsLoadingSkeleton() {
  return (
    <div
      className="space-y-8"
      role="status"
      aria-live="polite"
      aria-label="Loading events"
    >
      <div className="h-32 animate-pulse rounded-3xl border border-[#b8532a]/15 bg-[#efe0c8]/55" />
      <div className="overflow-hidden rounded-3xl border border-[#b8532a]/15 bg-[#fffaf2]">
        <div className="grid lg:grid-cols-12">
          <div className="min-h-[240px] animate-pulse bg-[#efe0c8]/70 lg:col-span-6 lg:min-h-[320px]" />
          <div className="space-y-4 p-8 lg:col-span-6">
            <div className="h-5 w-36 animate-pulse rounded-full bg-[#efe0c8]" />
            <div className="h-9 w-2/3 animate-pulse rounded-lg bg-[#efe0c8]" />
            <div className="h-4 w-full animate-pulse rounded bg-[#efe0c8]/70" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-[#efe0c8]/70" />
            <div className="mt-8 h-10 w-36 animate-pulse rounded-full bg-[#efe0c8]" />
          </div>
        </div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-[#b8532a]/15 bg-[#fffaf2]"
          >
            <div className="aspect-[16/9] animate-pulse bg-[#efe0c8]/70" />
            <div className="space-y-3 p-5">
              <div className="h-4 w-24 animate-pulse rounded-full bg-[#efe0c8]" />
              <div className="h-6 w-3/4 animate-pulse rounded bg-[#efe0c8]" />
              <div className="h-4 w-full animate-pulse rounded bg-[#efe0c8]/70" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface EventsErrorStateProps {
  message: string;
  onRetry: () => void;
}

function EventsErrorState({ message, onRetry }: EventsErrorStateProps) {
  return (
    <div
      className="rounded-3xl border border-[#8f391b]/25 bg-gradient-to-b from-[#fffaf2] to-[#efe0c8]/60 px-6 py-14 text-center sm:px-12"
      role="alert"
    >
      <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8f391b]">
        Unable to Load Events
      </p>
      <h2 className="mt-2.5 font-serif text-2xl font-semibold tracking-tight text-[#1e2436]">
        We couldn&apos;t reach the events schedule
      </h2>
      <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#1e2436]/75">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#8f391b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
      >
        Try again
      </button>
    </div>
  );
}

export function EventsDiscovery() {
  const { audience } = useAudience();

  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [reloadNonce, setReloadNonce] = useState(0);

  const [category, setCategory] = useState<CategoryFilter>('all');
  const [pricing, setPricing] = useState<PricingFilter>('all');
  const [mode, setMode] = useState<ModeFilter>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoadState({ status: 'loading' });
      try {
        const items = await getEvents({}, controller.signal);
        if (!controller.signal.aborted) {
          setLoadState({ status: 'ready', events: items });
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error && err.message
            ? 'The Events API is currently unreachable. Please check your connection and try again.'
            : 'An unexpected error occurred while loading events.';
        setLoadState({ status: 'error', message });
      }
    }

    void load();
    return () => controller.abort();
  }, [reloadNonce]);

  const handleRetry = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  const events = useMemo(
    () => (loadState.status === 'ready' ? loadState.events : []),
    [loadState],
  );

  const categoryCounts = useMemo<Record<CategoryFilter, number>>(
    () => ({
      all: events.length,
      technical: events.filter((e) => e.category === 'technical').length,
      cultural: events.filter((e) => e.category === 'cultural').length,
      other: events.filter((e) => e.category === 'other').length,
    }),
    [events],
  );

  const majorTotal = useMemo(
    () => events.filter((e) => e.tier === 'major').length,
    [events],
  );
  const minorTotal = useMemo(
    () => events.filter((e) => e.tier === 'minor').length,
    [events],
  );

  const filteredEvents = useMemo(
    () =>
      filterEvents(events, {
        category: category === 'all' ? undefined : category,
        pricing: pricing === 'all' ? undefined : pricing,
        mode: mode === 'all' ? undefined : mode,
        search,
      }),
    [events, category, pricing, mode, search],
  );

  const majorEvents = useMemo(
    () => filteredEvents.filter((e) => e.tier === 'major'),
    [filteredEvents],
  );

  const minorEvents = useMemo(
    () => filteredEvents.filter((e) => e.tier === 'minor'),
    [filteredEvents],
  );

  const handleReset = () => {
    setCategory('all');
    setPricing('all');
    setMode('all');
    setSearch('');
  };

  return (
    <div className="space-y-12">
      {/* Editorial Desert Festival Hero */}
      <section className="relative overflow-hidden rounded-[2rem] border border-[#b8532a]/25 bg-gradient-to-br from-[#efe0c8] via-[#f7ecdb] to-[#fbf4e9] p-7 shadow-[0_20px_54px_-32px_rgba(143,57,27,0.35)] sm:p-10 lg:p-12">
        <svg
          className="pointer-events-none absolute -right-12 -bottom-10 h-64 w-96 opacity-25"
          viewBox="0 0 400 240"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="290" cy="80" r="52" fill="#d9934c" fillOpacity="0.45" />
          <circle
            cx="290"
            cy="80"
            r="84"
            stroke="#8f391b"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
          <path
            d="M0 190 Q120 120 240 165 T400 140 V240 H0 Z"
            fill="#b8532a"
            fillOpacity="0.22"
          />
          <path
            d="M60 240 Q180 175 300 205 T400 185 V240 H60 Z"
            fill="#8f391b"
            fillOpacity="0.2"
          />
        </svg>

        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#b8532a]/25 bg-[#fbf4e9]/85 px-3.5 py-1 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8f391b]">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#b8532a]"
                aria-hidden="true"
              />
              <span>Oneiros 2027 · Desert Festival</span>
            </div>

            <h1 className="mt-4 font-serif text-4xl font-semibold tracking-tight text-[#1e2436] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
              Events &amp; Flagship Experiences
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#1e2436]/80">
              Explore technical sprints, cultural showdowns, and pavilion
              competitions at Manipal University Jaipur. Pricing below updates
              automatically for{' '}
              <span className="font-semibold text-[#8f391b]">
                {getAudienceLabel(audience)}
              </span>{' '}
              participants.
            </p>
          </div>

          {loadState.status === 'ready' && (
            <dl className="grid grid-cols-3 gap-4 border-t border-[#b8532a]/20 pt-5 sm:gap-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
                  Total
                </dt>
                <dd className="mt-1 font-serif text-3xl font-semibold tabular-nums text-[#1e2436]">
                  {events.length}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
                  Major
                </dt>
                <dd className="mt-1 font-serif text-3xl font-semibold tabular-nums text-[#1e2436]">
                  {majorTotal}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
                  Minor
                </dt>
                <dd className="mt-1 font-serif text-3xl font-semibold tabular-nums text-[#1e2436]">
                  {minorTotal}
                </dd>
              </div>
            </dl>
          )}
        </div>
      </section>

      {loadState.status === 'loading' ? (
        <EventsLoadingSkeleton />
      ) : loadState.status === 'error' ? (
        <EventsErrorState message={loadState.message} onRetry={handleRetry} />
      ) : (
        <>
          {/* Interactive Category Navigation & Filters */}
          <section aria-label="Filter events">
            <EventsFilters
              category={category}
              pricing={pricing}
              mode={mode}
              search={search}
              categoryCounts={categoryCounts}
              resultCount={filteredEvents.length}
              totalCount={events.length}
              onCategoryChange={setCategory}
              onPricingChange={setPricing}
              onModeChange={setMode}
              onSearchChange={setSearch}
              onReset={handleReset}
            />
          </section>

          {/* Event Listings */}
          {events.length === 0 ? (
            <EventsEmptyState kind="empty" />
          ) : filteredEvents.length === 0 ? (
            <EventsEmptyState
              kind="no-results"
              searchQuery={search.trim() || undefined}
              onResetFilters={handleReset}
            />
          ) : (
            <div className="space-y-14">
              {majorEvents.length > 0 && (
                <section
                  aria-labelledby="major-events-heading"
                  className="space-y-6"
                >
                  <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#b8532a]/20 pb-3">
                    <div>
                      <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8f391b]">
                        Flagship Lineup
                      </p>
                      <h2
                        id="major-events-heading"
                        className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#1e2436]"
                      >
                        Major Events
                      </h2>
                    </div>
                    <span className="text-xs font-medium tabular-nums text-[#1e2436]/65">
                      {majorEvents.length}{' '}
                      {majorEvents.length === 1 ? 'spotlight' : 'spotlights'}
                    </span>
                  </div>

                  <div className="space-y-7">
                    {majorEvents.map((event, index) => (
                      <MajorEventSpotlight
                        key={event.id}
                        event={event}
                        index={index}
                      />
                    ))}
                  </div>
                </section>
              )}

              {minorEvents.length > 0 && (
                <section
                  aria-labelledby="minor-events-heading"
                  className="space-y-6"
                >
                  <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#b8532a]/20 pb-3">
                    <div>
                      <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8f391b]">
                        Festival Discoveries
                      </p>
                      <h2
                        id="minor-events-heading"
                        className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#1e2436]"
                      >
                        Minor Events
                      </h2>
                    </div>
                    <span className="text-xs font-medium tabular-nums text-[#1e2436]/65">
                      {minorEvents.length}{' '}
                      {minorEvents.length === 1 ? 'event' : 'events'}
                    </span>
                  </div>

                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {minorEvents.map((event) => (
                      <MinorEventCard key={event.id} event={event} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
