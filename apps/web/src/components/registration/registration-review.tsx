import {
  getAudienceLabel,
  getCategoryLabel,
  getRegistrationTypeLabel,
  getTierLabel,
} from '@/components/events';
import type { EventDetail } from '@oneiros/shared';
import {
  MAX_REFERRAL_CODE_LENGTH,
  type FeeBreakdown,
  type RegistrationParticipant,
  type TeammateDraft,
} from './registration-validation';

interface RegistrationReviewProps {
  event: EventDetail;
  participant?: RegistrationParticipant | null;
  teamName: string;
  teammates: readonly TeammateDraft[];
  isTeamEvent: boolean;
  breakdown: FeeBreakdown;
  referralCode: string;
  referralCodeError: string | null;
  onReferralCodeChange: (value: string) => void;
  onBackToEdit: () => void;
}

export function RegistrationReview({
  event,
  participant,
  teamName,
  teammates,
  isTeamEvent,
  breakdown,
  referralCode,
  referralCodeError,
  onReferralCodeChange,
  onBackToEdit,
}: RegistrationReviewProps) {
  const isOuthouse = breakdown.audience === 'outhouse';
  const trimmedTeamName = teamName.trim();

  return (
    <section
      aria-labelledby="review-heading"
      className="space-y-6 rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] p-6 sm:p-8"
    >
      <div className="border-b border-[#b8532a]/15 pb-4">
        <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8f391b]">
          Step 02 · Final Check
        </p>
        <h2
          id="review-heading"
          className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1e2436]"
        >
          Review your registration
        </h2>
        <p className="mt-1 text-xs text-[#1e2436]/70">
          Verify your details and fee breakdown before official sign-in and
          checkout are enabled.
        </p>
      </div>

      {/* Event Summary */}
      <dl className="grid gap-4 rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
            Event
          </dt>
          <dd className="mt-1 font-semibold text-[#1e2436]">{event.title}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
            Category &amp; Tier
          </dt>
          <dd className="mt-1 font-medium text-[#1e2436]">
            {getCategoryLabel(event.category)} · {getTierLabel(event.tier)}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
            Registration Type
          </dt>
          <dd className="mt-1 font-medium text-[#1e2436]">
            {getRegistrationTypeLabel(event.registrationType)}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
            Audience
          </dt>
          <dd className="mt-1 font-medium text-[#1e2436]">
            {getAudienceLabel(breakdown.audience)}
          </dd>
        </div>
        {isTeamEvent && trimmedTeamName && (
          <div className="sm:col-span-2">
            <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
              Team Name
            </dt>
            <dd className="mt-1 font-semibold text-[#1e2436]">
              {trimmedTeamName}
            </dd>
          </div>
        )}
      </dl>

      {/* Participant / Leader */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold tracking-[0.1em] uppercase text-[#8f391b]">
          {isTeamEvent ? 'Team Leader' : 'Participant'}
        </h3>
        {participant ? (
          <div className="rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 px-4 py-3 text-sm">
            <p className="font-semibold text-[#1e2436]">{participant.name}</p>
            <p className="text-xs text-[#1e2436]/70">{participant.email}</p>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#b8532a]/30 bg-[#fbf4e9]/70 px-4 py-3 text-xs text-[#1e2436]/75">
            Leader / participant details will be attached automatically after
            sign-in.
          </div>
        )}
      </div>

      {/* Teammates */}
      {isTeamEvent && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-[0.1em] uppercase text-[#8f391b]">
              Additional Teammates ({teammates.length})
            </h3>
            <span className="text-xs font-medium tabular-nums text-[#1e2436]/65">
              Total roster: {breakdown.totalMembers}
            </span>
          </div>

          <ul className="divide-y divide-[#b8532a]/12 overflow-hidden rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/70">
            {teammates.map((member, index) => (
              <li
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <div>
                  <span className="mr-2 text-xs font-semibold tabular-nums text-[#8f391b]">
                    #{index + 1}
                  </span>
                  <span className="font-medium text-[#1e2436]">
                    {member.name.trim()}
                  </span>
                </div>
                <span className="break-all text-xs text-[#1e2436]/70">
                  {member.email.trim().toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Campus Ambassador Referral Code — Outhouse ONLY */}
      {isOuthouse && (
        <div className="rounded-2xl border border-[#b8532a]/20 bg-[#efe0c8]/40 p-4">
          <label
            htmlFor="ca-referral-code"
            className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1e2436]"
          >
            <span>Campus Ambassador Referral Code</span>
            <span className="text-[11px] font-normal text-[#1e2436]/55">
              Optional · Outhouse only
            </span>
          </label>
          <input
            id="ca-referral-code"
            type="text"
            value={referralCode}
            onChange={(e) => onReferralCodeChange(e.target.value.toUpperCase())}
            placeholder="e.g., ONO27-CA104"
            maxLength={MAX_REFERRAL_CODE_LENGTH + 1}
            aria-invalid={Boolean(referralCodeError)}
            aria-describedby={
              referralCodeError ? 'ca-referral-error' : 'ca-referral-hint'
            }
            className={`mt-2 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm uppercase tracking-wide text-[#1e2436] placeholder:normal-case placeholder:tracking-normal placeholder:text-[#1e2436]/40 transition focus:outline-none focus:ring-2 ${
              referralCodeError
                ? 'border-red-600/60 focus:border-red-600 focus:ring-red-600/15'
                : 'border-[#b8532a]/25 focus:border-[#b8532a] focus:ring-[#b8532a]/20'
            }`}
          />
          {referralCodeError ? (
            <p
              id="ca-referral-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-700"
            >
              {referralCodeError}
            </p>
          ) : (
            <p
              id="ca-referral-hint"
              className="mt-1.5 text-[11px] text-[#1e2436]/65"
            >
              If you were referred by an Oneiros 2027 Campus Ambassador, enter
              their code here. Referral credit is recorded only after verified
              payment.
            </p>
          )}
        </div>
      )}

      {/* Total Payable Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#b8532a]/25 bg-[#efe0c8]/55 px-5 py-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#8f391b]">
            Total Amount Payable
          </p>
          <p className="mt-0.5 text-xs text-[#1e2436]/70">
            {breakdown.feeNote}
          </p>
        </div>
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

      {/* Pending Auth / Payment Notice */}
      <div
        className="rounded-2xl border border-[#1e2436]/15 bg-[#1e2436]/[0.03] px-4 py-3 text-xs leading-relaxed text-[#1e2436]/80"
        role="note"
      >
        <p className="font-semibold text-[#1e2436]">
          Submission disabled in preview
        </p>
        <p className="mt-1">
          {breakdown.totalFeePaise === 0
            ? 'Free event confirmation requires authenticated sign-in, which is not yet enabled.'
            : 'Authentication and payment integration (CCAvenue / manual UPI verification) are pending. No registration or payment will be created.'}
        </p>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#b8532a]/15 pt-5">
        <button
          type="button"
          onClick={onBackToEdit}
          className="inline-flex items-center gap-2 rounded-full border border-[#b8532a]/40 px-5 py-2.5 text-sm font-medium text-[#8f391b] transition hover:bg-[#efe0c8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12.5 5l-5 5 5 5" />
          </svg>
          <span>Edit Details</span>
        </button>

        <button
          type="button"
          disabled
          className="inline-flex cursor-not-allowed items-center gap-2 rounded-full bg-[#1e2436]/20 px-6 py-2.5 text-sm font-medium text-[#1e2436]/60"
        >
          {breakdown.totalFeePaise === 0
            ? 'Confirm Registration (Sign-In Pending)'
            : 'Proceed to Payment (Auth & Checkout Pending)'}
        </button>
      </div>
    </section>
  );
}
