import Link from 'next/link';

export default function EventNotFound() {
  return (
    <section className="mx-auto max-w-xl rounded-3xl border border-[#b8532a]/20 bg-gradient-to-b from-[#fffaf2] to-[#efe0c8]/60 px-8 py-16 text-center">
      <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#8f391b]">
        404 · Event Not Found
      </p>
      <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#1e2436]">
        This event could not be found
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-[#1e2436]/75">
        The event link may be outdated or the event has not been published yet.
        Browse the full Oneiros 2027 lineup to explore active events.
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
