'use client';

import { useAudience } from '@/lib/audience-context';

export function AudienceToggle() {
  const { audience, setAudience } = useAudience();

  return (
    <div
      className="inline-flex rounded-full border border-[#b8532a]/30 bg-white/70 p-1 text-sm"
      role="group"
      aria-label="Participant type"
    >
      <button
        type="button"
        onClick={() => setAudience('in_house')}
        className={`rounded-full px-3 py-1 font-medium transition ${
          audience === 'in_house'
            ? 'bg-[#b8532a] text-white'
            : 'text-[#1e2436]/80 hover:text-[#1e2436]'
        }`}
      >
        In-House (MUJ)
      </button>
      <button
        type="button"
        onClick={() => setAudience('outhouse')}
        className={`rounded-full px-3 py-1 font-medium transition ${
          audience === 'outhouse'
            ? 'bg-[#b8532a] text-white'
            : 'text-[#1e2436]/80 hover:text-[#1e2436]'
        }`}
      >
        Outhouse
      </button>
    </div>
  );
}
