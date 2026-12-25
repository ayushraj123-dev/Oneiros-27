import { getAudienceLabel } from '@/components/events';
import type { AudienceType } from '@oneiros/shared';
import type { RegistrationParticipant } from './registration-validation';

interface ParticipantDetailsProps {
  participant?: RegistrationParticipant | null;
  audience: AudienceType;
  isTeamEvent: boolean;
}

export function ParticipantDetails({
  participant,
  audience,
  isTeamEvent,
}: ParticipantDetailsProps) {
  const roleLabel = isTeamEvent ? 'Team Leader (counts as 1)' : 'Participant';

  return (
    <section
      aria-labelledby="participant-details-heading"
      className="rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] p-6 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8f391b]">
            {roleLabel}
          </p>
          <h2
            id="participant-details-heading"
            className="mt-1 font-serif text-xl font-semibold tracking-tight text-[#1e2436]"
          >
            {isTeamEvent ? 'Leader Account Details' : 'Your Account Details'}
          </h2>
        </div>

        <span className="inline-flex items-center rounded-full border border-[#b8532a]/25 bg-[#efe0c8]/70 px-3 py-1 text-[11px] font-semibold text-[#8f391b]">
          {getAudienceLabel(audience)}
        </span>
      </div>

      {participant ? (
        <dl className="mt-5 grid gap-4 rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
              Name
            </dt>
            <dd className="mt-1 font-medium text-[#1e2436]">
              {participant.name}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
              Email
            </dt>
            <dd className="mt-1 break-all font-medium text-[#1e2436]">
              {participant.email}
            </dd>
          </div>
          {participant.collegeName && (
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
                Institution
              </dt>
              <dd className="mt-1 font-medium text-[#1e2436]">
                {participant.collegeName}
              </dd>
            </div>
          )}
        </dl>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-[#b8532a]/35 bg-[#fbf4e9]/75 p-4 text-sm">
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#efe0c8] text-[#8f391b]"
              aria-hidden="true"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="10" cy="7" r="3" />
                <path d="M4 16.5a6 6 0 0 1 12 0" />
              </svg>
            </span>
            <div>
              <p className="font-semibold text-[#1e2436]">
                Not signed in yet (preview mode)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#1e2436]/70">
                {audience === 'in_house'
                  ? 'Your name and verified @muj.manipal.edu Outlook email will be loaded automatically after authentication.'
                  : 'Your name, verified email, and college details will be loaded automatically after authentication.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
