'use client';

import { useAudience } from '@/lib/audience-context';
import Link from 'next/link';

export default function HomePage() {
  const { audience } = useAudience();

  return (
    <section className="space-y-8">
      <div className="rounded-3xl border border-[#b8532a]/20 bg-gradient-to-br from-[#efe0c8] to-[#fbf4e9] p-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#8f391b]">
          Desert Festival Theme · {audience === 'in_house' ? 'In-House (MUJ)' : 'Outhouse (External)'}
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
          Oneiros 2027
        </h1>
        <p className="mt-4 max-w-2xl text-base text-[#1e2436]/80">
          {audience === 'in_house'
            ? 'Viewing MUJ student pricing, Outlook email verification, and internal campus routes.'
            : 'Viewing external participant pricing, accommodation booking, CA referral checkout, and visitor entry gates.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/events"
            className="rounded-full bg-[#b8532a] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#8f391b]"
          >
            Browse Events
          </Link>
          <Link
            href="/map"
            className="rounded-full border border-[#b8532a]/40 px-5 py-2.5 text-sm font-medium text-[#8f391b] hover:bg-[#efe0c8]"
          >
            Open Campus Map
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#b8532a]/15 bg-white/70 p-6">
          <h2 className="font-semibold">Major &amp; Minor Events</h2>
          <p className="mt-2 text-sm text-[#1e2436]/75">
            Flagship pronites plus Technical, Cultural, and Other events with solo &amp; team flows.
          </p>
        </div>
        <div className="rounded-2xl border border-[#b8532a]/15 bg-white/70 p-6">
          <h2 className="font-semibold">
            {audience === 'outhouse' ? 'Accommodation & Gatepass' : 'Teammate Linking'}
          </h2>
          <p className="mt-2 text-sm text-[#1e2436]/75">
            {audience === 'outhouse'
              ? 'Per-day stay booking, ID upload, room assignment, Wi-Fi login & gatepass download.'
              : 'Add teammates by name & Outlook email; rosters lock automatically after payment.'}
          </p>
        </div>
        <div className="rounded-2xl border border-[#b8532a]/15 bg-white/70 p-6">
          <h2 className="font-semibold">Payments</h2>
          <p className="mt-2 text-sm text-[#1e2436]/75">
            CCAvenue gateway with static UPI QR (12-digit UTR + screenshot) fallback verification.
          </p>
        </div>
      </div>
    </section>
  );
}
