'use client';

import { useMemo, useRef, useState } from 'react';
import { useAudience } from '@/lib/audience-context';
import type { EventDetail } from '@oneiros/shared';
import { ParticipantDetails } from './participant-details';
import { RegistrationAccessState } from './registration-access-state';
import { RegistrationLayout } from './registration-layout';
import { RegistrationReview } from './registration-review';
import type { RegistrationStep } from './registration-steps';
import { RegistrationSummary } from './registration-summary';
import { TeamRegistrationForm } from './team-registration-form';
import {
  calculateRegistrationBreakdown,
  getAdditionalTeammateBounds,
  isEventFull,
  validateReferralCode,
  validateTeamName,
  validateTeammates,
  type RegistrationParticipant,
  type TeammateDraft,
} from './registration-validation';

interface RegistrationFlowProps {
  event: EventDetail;
  allowDevPreview: boolean;
  participant?: RegistrationParticipant | null;
}

function createEmptyTeammate(id: string): TeammateDraft {
  return { id, name: '', email: '' };
}

export function RegistrationFlow({
  event,
  allowDevPreview,
  participant = null,
}: RegistrationFlowProps) {
  const { audience } = useAudience();

  const bounds = useMemo(() => getAdditionalTeammateBounds(event), [event]);
  const nextIdRef = useRef(bounds.minAdditional + 1);

  const [currentStep, setCurrentStep] = useState<RegistrationStep>('details');
  const [teamName, setTeamName] = useState('');
  const [teammates, setTeammates] = useState<TeammateDraft[]>(() =>
    Array.from({ length: bounds.minAdditional }, (_, i) =>
      createEmptyTeammate(`member-${i + 1}`),
    ),
  );
  const [referralCode, setReferralCode] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const totalMembers = bounds.isTeamEvent ? 1 + teammates.length : 1;

  const breakdown = useMemo(
    () => calculateRegistrationBreakdown(event, audience, totalMembers),
    [event, audience, totalMembers],
  );

  const teamNameError = useMemo(
    () => (bounds.isTeamEvent ? validateTeamName(teamName) : null),
    [bounds.isTeamEvent, teamName],
  );

  const teammatesValidation = useMemo(
    () => validateTeammates(teammates, bounds, participant?.email ?? null),
    [teammates, bounds, participant?.email],
  );

  const referralCodeError = useMemo(
    () => (audience === 'outhouse' ? validateReferralCode(referralCode) : null),
    [audience, referralCode],
  );

  const isDetailsValid = !teamNameError && teammatesValidation.isValid;

  if (isEventFull(event)) {
    return (
      <RegistrationAccessState
        kind="full"
        eventSlug={event.slug}
        eventTitle={event.title}
        capacity={event.capacity}
        registeredCount={event.registeredCount}
      />
    );
  }

  // Never expose an interactive registration preview in production while
  // authentication and payment integration are unimplemented.
  if (!allowDevPreview && !participant) {
    return (
      <RegistrationAccessState
        kind="auth-required"
        eventSlug={event.slug}
        eventTitle={event.title}
      />
    );
  }

  const handleAddTeammate = () => {
    if (teammates.length >= bounds.maxAdditional) return;
    const id = `member-${nextIdRef.current++}`;
    setTeammates((prev) => [...prev, createEmptyTeammate(id)]);
  };

  const handleTeammateChange = (
    id: string,
    field: 'name' | 'email',
    value: string,
  ) => {
    setTeammates((prev) =>
      prev.map((member) =>
        member.id === id ? { ...member, [field]: value } : member,
      ),
    );
  };

  const handleRemoveTeammate = (id: string) => {
    if (teammates.length <= bounds.minAdditional) return;
    setTeammates((prev) => prev.filter((member) => member.id !== id));
  };

  const handleContinueToReview = () => {
    setShowErrors(true);
    if (!isDetailsValid) return;
    setCurrentStep('review');
  };

  const handleStepSelect = (step: RegistrationStep) => {
    if (step === 'details') {
      setCurrentStep('details');
      return;
    }
    handleContinueToReview();
  };

  return (
    <RegistrationLayout
      event={event}
      audience={audience}
      currentStep={currentStep}
      canOpenReview={isDetailsValid}
      showDevBanner={allowDevPreview && !participant}
      onStepSelect={handleStepSelect}
      summary={
        <RegistrationSummary eventTitle={event.title} breakdown={breakdown} />
      }
    >
      {currentStep === 'details' ? (
        <>
          <ParticipantDetails
            participant={participant}
            audience={audience}
            isTeamEvent={bounds.isTeamEvent}
          />

          {bounds.isTeamEvent ? (
            <TeamRegistrationForm
              teamName={teamName}
              teamNameError={teamNameError}
              teammates={teammates}
              bounds={bounds}
              validation={teammatesValidation}
              showErrors={showErrors}
              onTeamNameChange={setTeamName}
              onAddTeammate={handleAddTeammate}
              onTeammateChange={handleTeammateChange}
              onRemoveTeammate={handleRemoveTeammate}
            />
          ) : (
            <section className="rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] p-6 sm:p-7">
              <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8f391b]">
                Individual Entry
              </p>
              <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight text-[#1e2436]">
                {event.registrationType === 'free_solo'
                  ? 'Free solo registration'
                  : 'Paid solo registration'}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#1e2436]/75">
                {event.registrationType === 'free_solo'
                  ? 'This event has a zero registration fee. No teammates are required—your spot will be confirmed once official authentication is enabled.'
                  : 'This is an individual paid event with a fixed entry fee for your selected audience. Review the fee summary before proceeding.'}
              </p>
            </section>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] px-6 py-4">
            <p className="text-xs text-[#1e2436]/70">
              {showErrors && !isDetailsValid
                ? 'Please fix the highlighted errors above to continue.'
                : 'Continue to review your roster and fee breakdown.'}
            </p>
            <button
              type="button"
              onClick={handleContinueToReview}
              className="inline-flex items-center gap-2 rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#8f391b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
            >
              <span>Review Registration</span>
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
                <path d="M4 10h12" />
                <path d="M11 5l5 5-5 5" />
              </svg>
            </button>
          </div>
        </>
      ) : (
        <RegistrationReview
          event={event}
          participant={participant}
          teamName={teamName}
          teammates={teammates}
          isTeamEvent={bounds.isTeamEvent}
          breakdown={breakdown}
          referralCode={referralCode}
          referralCodeError={referralCodeError}
          onReferralCodeChange={setReferralCode}
          onBackToEdit={() => setCurrentStep('details')}
        />
      )}
    </RegistrationLayout>
  );
}
