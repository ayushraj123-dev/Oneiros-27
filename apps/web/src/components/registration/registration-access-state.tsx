import Link from 'next/link';

interface RegistrationAccessStateProps {
  kind: 'auth-required' | 'full' | 'not-found';
  eventSlug: string;
  eventTitle?: string;
  capacity?: number | null;
  registeredCount?: number;
}

export function DevPreviewBanner() {
  return (
    <div
      className="flex flex-wrap items-start gap-3 rounded-2xl border border-[#b8532a]/35 bg-[#efe0c8]/65 px-4 py-3 text-xs leading-relaxed text-[#1e2436]"
      role="note"
    >
      <span className="mt-0.5 inline-flex shrink-0 items-center rounded-full bg-[#8f391b] px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase text-[#fbf4e9]">
        Local Dev Preview
      </span>
      <p className="min-w-0 flex-1 text-[#1e2436]/85">
        Previewing the registration interface before authentication and payment
        services are connected. No account is signed in, and registration or
        payment submission is disabled.
      </p>
    </div>
  );
}

export function RegistrationAccessState({
  kind,
  eventSlug,
  eventTitle,
  capacity,
  registeredCount,
}: RegistrationAccessStateProps) {
  const isFull = kind === 'full';
  const isNotFound = kind === 'not-found';

  return (
    <section className="mx-auto max-w-2xl rounded-[2rem] border border-[#b8532a]/25 bg-gradient-to-b from-[#fffaf2] to-[#efe0c8]/55 px-6 py-14 text-center shadow-[0_18px_48px_-30px_rgba(143,57,27,0.3)] sm:px-10">
      <div
        className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#b8532a]/25 bg-[#fbf4e9] text-[#8f391b]"
        aria-hidden="true"
      >
        <svg
          className="h-6 w-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {isFull ? (
            <>
              <circle cx="12" cy="12" r="9" />
              <line x1="8" y1="12" x2="16" y2="12" />
            </>
          ) : isNotFound ? (
            <>
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.2" y2="16.2" />
            </>
          ) : (
            <>
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </>
          )}
        </svg>
      </div>

      <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8f391b]">
        {isFull
          ? 'Registration Closed · Capacity Full'
          : isNotFound
            ? '404 · Event Not Found'
            : 'Sign-In Required'}
      </p>

      <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#1e2436]">
        {isFull
          ? `${eventTitle ?? 'This event'} is currently full`
          : isNotFound
            ? 'This event could not be found'
            : 'Registration opens with official sign-in'}
      </h1>

      <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#1e2436]/75">
        {isFull
          ? `All ${capacity ?? ''} available spots${
              typeof registeredCount === 'number'
                ? ` (${registeredCount} registered)`
                : ''
            } have been filled.`
          : isNotFound
            ? 'The event link may be outdated or the event has not been published yet.'
            : 'Participant authentication and checkout are being finalized for Oneiros 2027. Please sign in once official registration opens to confirm your spot.'}
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        {!isNotFound && (
          <Link
            href={`/events/${eventSlug}`}
            className="inline-flex items-center gap-2 rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#8f391b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
          >
            Back to Event Details
          </Link>
        )}
        <Link
          href="/events"
          className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b] ${
            isNotFound
              ? 'bg-[#b8532a] text-white hover:bg-[#8f391b]'
              : 'border border-[#b8532a]/40 text-[#8f391b] hover:bg-[#efe0c8]'
          }`}
        >
          Browse All Events
        </Link>
      </div>
    </section>
  );
}
