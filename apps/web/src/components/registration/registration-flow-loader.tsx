'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getEventBySlug, type EventDetail } from '@/lib/events-adapter';
import { RegistrationAccessState } from './registration-access-state';
import { RegistrationFlow } from './registration-flow';

type LoaderState =
  | { status: 'loading' }
  | { status: 'not_found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; event: EventDetail };

function RegistrationSkeleton() {
  return (
    <div
      className="space-y-8"
      role="status"
      aria-live="polite"
      aria-label="Loading registration details"
    >
      <div className="h-5 w-48 animate-pulse rounded bg-[#efe0c8]" />
      <div className="h-36 animate-pulse rounded-[2rem] border border-[#b8532a]/15 bg-[#efe0c8]/70" />
      <div className="grid grid-cols-2 gap-4">
        <div className="h-16 animate-pulse rounded-2xl bg-[#efe0c8]/60" />
        <div className="h-16 animate-pulse rounded-2xl bg-[#efe0c8]/40" />
      </div>
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="h-44 animate-pulse rounded-3xl border border-[#b8532a]/15 bg-[#fffaf2]" />
          <div className="h-64 animate-pulse rounded-3xl border border-[#b8532a]/15 bg-[#fffaf2]" />
        </div>
        <div className="h-72 animate-pulse rounded-3xl border border-[#b8532a]/15 bg-[#fffaf2] lg:col-span-4" />
      </div>
    </div>
  );
}

interface RegistrationFlowLoaderProps {
  slug: string;
  allowDevPreview: boolean;
}

export function RegistrationFlowLoader({
  slug,
  allowDevPreview,
}: RegistrationFlowLoaderProps) {
  const [state, setState] = useState<LoaderState>({ status: 'loading' });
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
    return <RegistrationSkeleton />;
  }

  if (state.status === 'not_found') {
    return <RegistrationAccessState kind="not-found" eventSlug={slug} />;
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
          We couldn&apos;t load registration details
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

  return (
    <RegistrationFlow
      event={state.event}
      allowDevPreview={allowDevPreview}
    />
  );
}
