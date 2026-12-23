'use client';

import type { EventSummary } from '@oneiros/shared';
import { useAudience } from '@/lib/audience-context';
import { getAudienceLabel, getFormattedEventFee } from './event-utils';

interface EventPriceDisplayProps {
  event: Pick<
    EventSummary,
    'registrationType' | 'feeInHousePaise' | 'feeOuthousePaise'
  >;
  size?: 'sm' | 'lg';
  showAudienceLabel?: boolean;
}

export function EventPriceDisplay({
  event,
  size = 'sm',
  showAudienceLabel = false,
}: EventPriceDisplayProps) {
  const { audience } = useAudience();
  const fee = getFormattedEventFee(event, audience, 1);

  return (
    <div className="flex flex-col">
      {showAudienceLabel && (
        <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-[#8f391b]/80">
          {getAudienceLabel(audience)}
        </span>
      )}
      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        <span
          className={`font-semibold tabular-nums ${
            fee.amountPaise === 0 ? 'text-emerald-800' : 'text-[#1e2436]'
          } ${size === 'lg' ? 'text-2xl sm:text-3xl' : 'text-lg'}`}
        >
          {fee.display}
        </span>
        {fee.qualifier && (
          <span className="text-xs text-[#1e2436]/65">{fee.qualifier}</span>
        )}
      </div>
    </div>
  );
}
