import type { EventCategory, EventTier, RegistrationType } from '@oneiros/shared';
import { isEventFree, isEventTeam } from '@/lib/events-adapter';
import { getCategoryLabel, getTierLabel } from './event-utils';

const CATEGORY_STYLES: Record<EventCategory, string> = {
  technical: 'border-[#1e2436]/20 bg-[#1e2436]/8 text-[#1e2436]',
  cultural: 'border-[#b8532a]/30 bg-[#b8532a]/10 text-[#8f391b]',
  other: 'border-[#a46b2c]/30 bg-[#d9934c]/15 text-[#6f4212]',
};

export function TierBadge({ tier }: { tier: EventTier }) {
  const isMajor = tier === 'major';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.06em] uppercase ${
        isMajor
          ? 'bg-[#8f391b] text-[#fbf4e9]'
          : 'border border-[#b8532a]/25 bg-[#efe0c8]/80 text-[#8f391b]'
      }`}
    >
      {isMajor && (
        <span className="h-1.5 w-1.5 rounded-full bg-[#f4c27a]" aria-hidden="true" />
      )}
      {getTierLabel(tier)}
    </span>
  );
}

export function CategoryBadge({ category }: { category: EventCategory }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-[0.04em] uppercase ${CATEGORY_STYLES[category]}`}
    >
      {getCategoryLabel(category)}
    </span>
  );
}

export function RegistrationModeBadges({
  registrationType,
}: {
  registrationType: RegistrationType;
}) {
  const free = isEventFree({ registrationType });
  const team = isEventTeam({ registrationType });

  return (
    <>
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
          free
            ? 'border-emerald-800/20 bg-emerald-50/90 text-emerald-900'
            : 'border-[#b8532a]/20 bg-white/80 text-[#1e2436]/80'
        }`}
      >
        {free ? 'Free Entry' : 'Paid'}
      </span>
      <span className="inline-flex items-center rounded-full border border-[#1e2436]/15 bg-white/75 px-2.5 py-0.5 text-[11px] font-medium text-[#1e2436]/80">
        {team ? 'Team' : 'Solo'}
      </span>
    </>
  );
}
