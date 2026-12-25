import { getAudienceLabel, getRegistrationTypeLabel } from '@/components/events';
import type { FeeBreakdown } from './registration-validation';

interface RegistrationSummaryProps {
  eventTitle: string;
  breakdown: FeeBreakdown;
}

export function RegistrationSummary({
  eventTitle,
  breakdown,
}: RegistrationSummaryProps) {
  return (
    <aside
      aria-label="Registration fee summary"
      className="sticky top-6 space-y-5 rounded-3xl border border-[#b8532a]/25 bg-[#fffaf2] p-6 shadow-[0_16px_42px_-28px_rgba(143,57,27,0.35)]"
    >
      <div>
        <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8f391b]">
          Fee Summary
        </p>
        <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight text-[#1e2436]">
          {eventTitle}
        </h2>
      </div>

      <dl className="space-y-3 border-t border-[#b8532a]/15 pt-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-[#1e2436]/70">Selected audience</dt>
          <dd className="font-medium text-[#1e2436]">
            {getAudienceLabel(breakdown.audience)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3">
          <dt className="text-[#1e2436]/70">Registration type</dt>
          <dd className="font-medium text-[#1e2436]">
            {getRegistrationTypeLabel(breakdown.registrationType)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3">
          <dt className="text-[#1e2436]/70">Participants</dt>
          <dd className="font-medium tabular-nums text-[#1e2436]">
            {breakdown.totalMembers}{' '}
            {breakdown.totalMembers === 1 ? 'person' : 'people'}
          </dd>
        </div>

        {breakdown.registrationType === 'per_user_team' &&
          breakdown.formattedPerUser && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#1e2436]/70">Fee per participant</dt>
              <dd className="font-medium tabular-nums text-[#1e2436]">
                {breakdown.formattedPerUser}
              </dd>
            </div>
          )}
      </dl>

      <div className="rounded-2xl border border-[#b8532a]/20 bg-[#efe0c8]/55 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs font-semibold tracking-[0.08em] uppercase text-[#8f391b]">
            Total Payable
          </span>
          <span
            className={`font-serif text-3xl font-semibold tabular-nums ${
              breakdown.totalFeePaise === 0
                ? 'text-emerald-800'
                : 'text-[#1e2436]'
            }`}
          >
            {breakdown.formattedTotal}
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#1e2436]/70">
          {breakdown.feeNote}
        </p>
      </div>
    </aside>
  );
}
