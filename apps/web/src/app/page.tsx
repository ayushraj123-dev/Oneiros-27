'use client';

import { useAudience } from '@/lib/audience-context';
import Link from 'next/link';

export default function HomePage() {
  const { audience } = useAudience();
  const isOuthouse = audience === 'outhouse';

  const cards = [
    {
      index: '01',
      title: 'Major & Minor Events',
      body: 'Flagship pronites plus Technical, Cultural, and Other events with solo & team flows.',
    },
    {
      index: '02',
      title: isOuthouse ? 'Accommodation & Gatepass' : 'Teammate Linking',
      body: isOuthouse
        ? 'Per-day stay booking, ID upload, room assignment, Wi-Fi login & gatepass download.'
        : 'Leader pays for intended team size, then sends single-use email invitations to fill seats.',
    },
    {
      index: '03',
      title: 'Payments',
      body: 'Planned CCAvenue gateway and manual UPI QR verification (integration pending).',
    },
  ];

  return (
    <section className="space-y-14">
      <div className="animate-rise space-y-6 pt-6 text-center sm:pt-10">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-cream/70">
          {isOuthouse ? 'Outhouse (External)' : 'In-House (MUJ)'}
        </p>
        <h1 className="font-display poster-shadow text-6xl uppercase leading-none text-cream sm:text-8xl">
          Oneiros 2027
        </h1>
        <p className="mx-auto max-w-2xl text-base text-cream/80 sm:text-lg">
          {isOuthouse
            ? 'Viewing external participant pricing, accommodation booking, CA referral checkout, and visitor entry gates.'
            : 'Viewing MUJ student pricing, Outlook email verification, and internal campus routes.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/events"
            className="rounded-full bg-ember px-6 py-3 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-night transition hover:-translate-y-0.5 hover:bg-cream"
          >
            Browse Events
          </Link>
          <Link
            href="/map"
            className="rounded-full border border-cream/40 px-6 py-3 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-cream transition hover:-translate-y-0.5 hover:border-ember hover:text-ember"
          >
            Open Campus Map
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card, i) => (
          <article
            key={card.index}
            className="glass-panel animate-rise rounded-2xl p-6 transition duration-300 hover:-translate-y-1 hover:border-ember/60"
            style={{ animationDelay: `${120 + i * 90}ms` }}
          >
            <p className="font-mono text-xs font-semibold tracking-[0.3em] text-ember">{card.index}</p>
            <h2 className="mt-3 font-serif text-lg font-semibold text-cream">{card.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-cream/70">{card.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}