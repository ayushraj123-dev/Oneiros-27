'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getEventBySlug, type EventDetail } from '@/lib/events-adapter';
import { EventDetailView } from './event-detail-view';

type DetailLoadState =
  | { status: 'loading' }
  | { status: 'not_found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; event: EventDetail };

function EventDetailSkeleton() {
  return (
    <div
      className="space-y-8"
      role="status"
      aria-live="polite"
      aria-label="Loading event details"
    >
      <div className="h-5 w-40 animate-pulse rounded bg-[#efe0c8]" />
      <div className="h-60 animate-pulse rounded-[2rem] border border-[#b8532a]/15 bg-[#efe0c8]/70 sm:h-80 lg:h-[22rem]" />
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="h-36 animate-pulse rounded-3xl border border-[#b8532a]/15 bg-[#fffaf2]" />
          <div className="h-64 animate-pulse rounded-3xl border border-[#b8532a]/15 bg-[#fffaf2]" />
        </div>
        <div className="h-80 animate-pulse rounded-3xl border border-[#b8532a]/15 bg-[#fffaf2] lg:col-span-4" />
      </div>
    </div>
  );
}

export function EventDetailLoader({ slug }: { slug: string }) {
  const [state, setState] = useState<DetailLoadState>({ status: 'loading' });
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setState({ status: 'loading' });
      try {
        const event = await getEventBySlug(slug, controller.signal);
        if (controller.signal.aborted) return;

        if (!event) {
          setState({ status: 'not_found' });
          return;
        }
        setState({ status: 'ready', event });
      } catch {
        if (controller.signal.aborted) return;
        setState({
          status: 'error',
          message:
            'The Events API is currently unreachable. Please check your connection and try again.',
        });
      }
    }

    void load();
    return () => controller.abort();
  }, [slug, reloadNonce]);

  const handleRetry = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  if (state.status === 'loading') {
    return <EventDetailSkeleton />;
  }

  if (state.status === 'not_found') {
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-[#b8532a]/20 bg-gradient-to-b from-[#fffaf2] to-[#efe0c8]/60 px-8 py-16 text-center">
        <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8f391b]">
          404 · Event Not Found
        </p>
        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#1e2436]">
          This event could not be found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#1e2436]/75">
          The event link may be outdated or the event has not been published
          yet. Browse the full Oneiros 2027 lineup to explore active events.
        </p>
        <Link
          href="/events"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#8f391b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
        >
          Back to Events
        </Link>
      </section>
    );
  }

  if (state.status === 'error') {
    return (
      <section
        className="mx-auto max-w-xl rounded-3xl border border-[#8f391b]/25 bg-gradient-to-b from-[#fffaf2] to-[#efe0c8]/60 px-8 py-16 text-center"
        role="alert"
      >
        <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8f391b]">
          Unable to Load Event
        </p>
        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#1e2436]">
          We couldn&apos;t load this event
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#1e2436]/75">
          {state.message}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-2 rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#8f391b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
          >
            Try again
          </button>
          <Link
            href="/events"
            className="inline-flex items-center gap-2 rounded-full border border-[#b8532a]/40 px-6 py-2.5 text-sm font-medium text-[#8f391b] transition hover:bg-[#efe0c8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
          >
            Back to Events
          </Link>
        </div>
      </section>
    );
  }

  return <EventDetailView event={state.event} />;
}
