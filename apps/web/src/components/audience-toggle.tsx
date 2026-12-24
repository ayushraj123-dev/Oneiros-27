'use client';

import { useAudience } from '@/lib/audience-context';
import type { AudienceType } from '@oneiros/shared';

const OPTIONS: { value: AudienceType; label: string }[] = [
  { value: 'in_house', label: 'In-House (MUJ)' },
  { value: 'outhouse', label: 'Outhouse' },
];

export function AudienceToggle() {
  const { audience, setAudience } = useAudience();
  const index = audience === 'in_house' ? 0 : 1;

  return (
    <div
      role="group"
      aria-label="Participant type"
      className="relative inline-grid grid-cols-2 rounded-full border border-night/30 bg-cream p-1 text-sm font-semibold shadow-[0_2px_0_0_var(--color-night)]"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-night transition-transform duration-300 ease-out"
        style={{ transform: `translateX(${index * 100}%)` }}
      />
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          aria-pressed={audience === opt.value}
          onClick={() => setAudience(opt.value)}
          className={`relative z-10 rounded-full px-4 py-1.5 transition-colors duration-300 ${
            audience === opt.value ? 'text-cream' : 'text-night/70 hover:text-night'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}