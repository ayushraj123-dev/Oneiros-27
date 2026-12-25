import type { EventCategory, EventTier } from '@oneiros/shared';

interface EventArtworkProps {
  title: string;
  category: EventCategory;
  tier: EventTier;
  bannerUrl?: string | null;
  className?: string;
}

const PALETTE: Record<
  EventCategory,
  {
    bgFrom: string;
    bgVia: string;
    bgTo: string;
    sun: string;
    duneBack: string;
    duneMid: string;
    duneFront: string;
    arch: string;
    label: string;
  }
> = {
  technical: {
    bgFrom: '#1e2436',
    bgVia: '#383047',
    bgTo: '#b8532a',
    sun: '#f4c27a',
    duneBack: '#8f391b',
    duneMid: '#6d2d1d',
    duneFront: '#1e2436',
    arch: '#efe0c8',
    label: 'TECHNICAL ARENA',
  },
  cultural: {
    bgFrom: '#5b2217',
    bgVia: '#9e4322',
    bgTo: '#df9b56',
    sun: '#fbf4e9',
    duneBack: '#c87338',
    duneMid: '#8f391b',
    duneFront: '#3d1d17',
    arch: '#fbf4e9',
    label: 'DESERT STAGE',
  },
  other: {
    bgFrom: '#efe0c8',
    bgVia: '#e4caa3',
    bgTo: '#c98850',
    sun: '#8f391b',
    duneBack: '#d49d64',
    duneMid: '#b8532a',
    duneFront: '#73311b',
    arch: '#1e2436',
    label: 'FESTIVAL PAVILION',
  },
};

/**
 * Editorial Desert Festival visual banner.
 * Uses the event's `bannerUrl` when available; otherwise renders a crisp,
 * category-specific geometric dune illustration with zero external dependencies.
 */
export function EventArtwork({
  title,
  category,
  tier,
  bannerUrl,
  className = '',
}: EventArtworkProps) {
  if (bannerUrl) {
    return (
      <div className={`relative overflow-hidden bg-[#efe0c8] ${className}`}>
        <img
          src={bannerUrl}
          alt={title}
          className="h-full w-full object-cover"
          loading={tier === 'major' ? 'eager' : 'lazy'}
        />
      </div>
    );
  }

  const palette = PALETTE[category];
  const gradientId = `oneiros-sky-${category}-${tier}`;
  const isLightBackdrop = category === 'other';

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{
        background: `linear-gradient(155deg, ${palette.bgFrom} 0%, ${palette.bgVia} 52%, ${palette.bgTo} 100%)`,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 640 360"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={palette.bgFrom} />
            <stop offset="55%" stopColor={palette.bgVia} />
            <stop offset="100%" stopColor={palette.bgTo} />
          </linearGradient>
        </defs>

        <rect width="640" height="360" fill={`url(#${gradientId})`} />

        {/* Subtle geometric desert sun / celestial rings */}
        <circle
          cx={category === 'technical' ? 465 : 320}
          cy={tier === 'major' ? 132 : 120}
          r={tier === 'major' ? 68 : 54}
          fill={palette.sun}
          fillOpacity={isLightBackdrop ? 0.22 : 0.9}
        />
        <circle
          cx={category === 'technical' ? 465 : 320}
          cy={tier === 'major' ? 132 : 120}
          r={tier === 'major' ? 98 : 80}
          stroke={palette.arch}
          strokeOpacity="0.22"
          strokeWidth="1"
        />
        <circle
          cx={category === 'technical' ? 465 : 320}
          cy={tier === 'major' ? 132 : 120}
          r={tier === 'major' ? 132 : 108}
          stroke={palette.arch}
          strokeOpacity="0.12"
          strokeWidth="1"
          strokeDasharray="4 6"
        />

        {/* Category-specific architectural motif */}
        {category === 'technical' ? (
          <g stroke={palette.arch} strokeOpacity="0.2" strokeWidth="1">
            <line x1="60" y1="56" x2="260" y2="56" />
            <line x1="60" y1="88" x2="195" y2="88" />
            <line x1="60" y1="120" x2="155" y2="120" />
            <circle cx="260" cy="56" r="3" fill={palette.sun} fillOpacity="0.7" stroke="none" />
            <circle cx="195" cy="88" r="2.5" fill={palette.arch} fillOpacity="0.55" stroke="none" />
            <polygon
              points="465,64 524,132 465,200 406,132"
              strokeOpacity="0.28"
              fill="none"
            />
          </g>
        ) : category === 'cultural' ? (
          <g stroke={palette.arch} strokeOpacity="0.25" strokeWidth="1.2">
            {/* Jaipur / desert palace arch */}
            <path d="M236 270 V168 C236 112 288 86 320 68 C352 86 404 112 404 168 V270" />
            <path d="M258 270 V176 C258 134 294 112 320 96 C346 112 382 134 382 176 V270" strokeOpacity="0.16" />
            <line x1="320" y1="42" x2="320" y2="68" strokeOpacity="0.35" />
            <circle cx="320" cy="36" r="4" fill={palette.sun} fillOpacity="0.8" stroke="none" />
          </g>
        ) : (
          <g stroke={palette.arch} strokeOpacity="0.2" strokeWidth="1.2">
            {/* Open pavilion arch & horizon lines */}
            <path d="M200 265 A120 120 0 0 1 440 265" />
            <path d="M236 265 A84 84 0 0 1 404 265" strokeOpacity="0.15" />
            <line x1="80" y1="68" x2="560" y2="68" strokeOpacity="0.12" />
            <line x1="120" y1="86" x2="520" y2="86" strokeOpacity="0.08" />
          </g>
        )}

        {/* Layered desert dunes */}
        <path
          d="M0 245 Q135 190 280 232 T640 212 V360 H0 Z"
          fill={palette.duneBack}
          fillOpacity="0.88"
        />
        <path
          d="M0 278 Q190 228 360 266 T640 242 V360 H0 Z"
          fill={palette.duneMid}
          fillOpacity="0.95"
        />
        <path
          d="M0 314 Q150 282 325 304 T640 290 V360 H0 Z"
          fill={palette.duneFront}
        />
      </svg>

      {/* Subtle architectural label watermark */}
      <div
        className={`pointer-events-none absolute top-4 left-4 flex items-center gap-2 text-[10px] font-semibold tracking-[0.22em] uppercase ${
          isLightBackdrop ? 'text-[#1e2436]/65' : 'text-[#fbf4e9]/75'
        }`}
      >
        <span
          className={`inline-block h-1.5 w-1.5 rounded-full ${
            isLightBackdrop ? 'bg-[#8f391b]' : 'bg-[#f4c27a]'
          }`}
        />
        <span>{palette.label}</span>
      </div>
    </div>
  );
}
