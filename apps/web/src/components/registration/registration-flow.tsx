'use client';

import { useMemo, useState } from 'react';
import { useAudience } from '@/lib/audience-context';
import {
  createRegistration,
  LifecycleApiError,
} from '@/lib/registration-lifecycle-adapter';
import {
  calculateLifecycleFeeSummary,
  getTeamStatusMeta,
  isTeamRegistrationType,
  validateIntendedTeamSizeInput,
} from '@/lib/registration-lifecycle-utils';
import type { EventDetail, RegistrationRecord } from '@oneiros/shared';
import Link from 'next/link';
import { ParticipantDetails } from './participant-details';
import { RegistrationAccessState } from './registration-access-state';
import { RegistrationLayout } from './registration-layout';
import type { RegistrationStep } from './registration-steps';
import { RegistrationSummary } from './registration-summary';
import {
  isEventFull,
  MAX_REFERRAL_CODE_LENGTH,
  MAX_TEAM_NAME_LENGTH,
  validateReferralCode,
  validateTeamName,
  type RegistrationParticipant,
} from './registration-validation';

interface RegistrationFlowProps {
  event: EventDetail;
  allowDevPreview: boolean;
  participant?: RegistrationParticipant | null;
}

export function RegistrationFlow({
  event,
  allowDevPreview,
  participant = null,
}: RegistrationFlowProps) {
  const { audience } = useAudience();
  const isTeam = isTeamRegistrationType(event.registrationType);

  const [currentStep, setCurrentStep] = useState<RegistrationStep>('details');
  const [teamName, setTeamName] = useState('');
  const [intendedTeamSize, setIntendedTeamSize] = useState<number>(
    isTeam ? event.minTeamSize : 1,
  );
  const [referralCode, setReferralCode] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdRecord, setCreatedRecord] = useState<RegistrationRecord | null>(
    null,
  );

  const teamNameError = useMemo(
    () => (isTeam ? validateTeamName(teamName) : null),
    [isTeam, teamName],
  );
  const sizeError = useMemo(
    () => validateIntendedTeamSizeInput(event, intendedTeamSize),
    [event, intendedTeamSize],
  );
  const referralError = useMemo(
    () => (audience === 'outhouse' ? validateReferralCode(referralCode) : null),
    [audience, referralCode],
  );

  const breakdown = useMemo(
    () => calculateLifecycleFeeSummary(event, audience, intendedTeamSize),
    [event, audience, intendedTeamSize],
  );

  const isDetailsValid = !teamNameError && !sizeError;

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

  if (!allowDevPreview && !participant) {
    return (
      <RegistrationAccessState
        kind="auth-required"
        eventSlug={event.slug}
        eventTitle={event.title}
      />
    );
  }

  const handleSubmit = async () => {
    setSubmitError(null);
    if (!isDetailsValid || referralError) {
      setShowErrors(true);
      return;
    }

    setIsSubmitting(true);
    try {
      const record = await createRegistration({
        eventId: event.id,
        teamName: isTeam && teamName.trim() ? teamName.trim() : undefined,
        intendedTeamSize: isTeam ? intendedTeamSize : 1,
        caReferralCode:
          audience === 'outhouse' && referralCode.trim()
            ? referralCode.trim().toUpperCase()
            : undefined,
      });
      setCreatedRecord(record);
    } catch (err) {
      if (err instanceof LifecycleApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError('Unable to create registration. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (createdRecord) {
    const statusMeta = getTeamStatusMeta(createdRecord.teamStatus);
    return (
      <section className="mx-auto max-w-2xl space-y-6 rounded-[2rem] border border-[#b8532a]/25 bg-[#fffaf2] p-8 shadow-[0_18px_48px_-30px_rgba(143,57,27,0.3)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8f391b]">
            Registration Created
          </p>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.className}`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClassName}`}
              aria-hidden="true"
            />
            {statusMeta.label}
          </span>
        </div>

        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#1e2436]">
          {event.title}
        </h1>

        <dl className="grid gap-4 rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
              Registration ID
            </dt>
            <dd className="mt-1 break-all font-mono text-xs text-[#1e2436]">
              {createdRecord.id}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
              Seats
            </dt>
            <dd className="mt-1 font-medium tabular-nums text-[#1e2436]">
              {createdRecord.filledSeatCount} filled /{' '}
              {createdRecord.paidSeatCount ?? createdRecord.intendedTeamSize}{' '}
              {createdRecord.paidSeatCount !== null ? 'paid' : 'intended'}
            </dd>
          </div>
          {createdRecord.teamName && (
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
                Team Name
              </dt>
              <dd className="mt-1 font-semibold text-[#1e2436]">
                {createdRecord.teamName}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
              Amount Due
            </dt>
            <dd className="mt-1 font-semibold tabular-nums text-[#1e2436]">
              {breakdown.formattedTotal}
            </dd>
          </div>
        </dl>

        {createdRecord.teamStatus === 'pending_payment' && (
          <div
            className="rounded-2xl border border-amber-800/25 bg-amber-50/80 px-4 py-3 text-xs leading-relaxed text-amber-950"
            role="note"
          >
            <p className="font-semibold">Payment integration pending</p>
            <p className="mt-1">
              Your registration is saved in <strong>pending_payment</strong>{' '}
              state. Checkout (CCAvenue / manual UPI) is not yet enabled, and
              teammate invitations will unlock automatically once payment is
              verified.
            </p>
          </div>
        )}

        {createdRecord.teamStatus === 'forming' && (
          <p className="rounded-2xl border border-[#b8532a]/20 bg-[#efe0c8]/45 px-4 py-3 text-xs leading-relaxed text-[#1e2436]/80">
            Your team is in <strong>forming</strong> state. Open your
            Participant Dashboard to send email-specific invitations for the
            remaining seats.
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#8f391b]"
          >
            Go to Dashboard
          </Link>
          <Link
            href={`/events/${event.slug}`}
            className="inline-flex items-center gap-2 rounded-full border border-[#b8532a]/40 px-6 py-2.5 text-sm font-medium text-[#8f391b] transition hover:bg-[#efe0c8]"
          >
            Back to Event
          </Link>
        </div>
      </section>
    );
  }

  return (
    <RegistrationLayout
      event={event}
      audience={audience}
      currentStep={currentStep}
      canOpenReview={isDetailsValid}
      showDevBanner={allowDevPreview && !participant}
      onStepSelect={(step) => {
        if (step === 'details') setCurrentStep('details');
        else {
          setShowErrors(true);
          if (isDetailsValid) setCurrentStep('review');
        }
      }}
      summary={
        <RegistrationSummary
          eventTitle={event.title}
          breakdown={{
            audience: breakdown.audience,
            registrationType: breakdown.registrationType,
            totalMembers: breakdown.intendedTeamSize,
            baseFeePaise: breakdown.perUserFeePaise ?? breakdown.totalFeePaise,
            perUserFeePaise: breakdown.perUserFeePaise,
            totalFeePaise: breakdown.totalFeePaise,
            formattedPerUser: breakdown.formattedPerUser,
            formattedTotal: breakdown.formattedTotal,
            feeNote: breakdown.note,
          }}
        />
      }
    >
      {currentStep === 'details' ? (
        <>
          <ParticipantDetails
            participant={participant}
            audience={audience}
            isTeamEvent={isTeam}
          />

          {isTeam ? (
            <section className="space-y-6 rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] p-6 sm:p-7">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8f391b]">
                  Team Setup
                </p>
                <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight text-[#1e2436]">
                  Team Name &amp; Intended Size
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#1e2436]/70">
                  Declare your total team size including yourself as leader (
                  {event.minTeamSize}–{event.maxTeamSize} members). You do not
                  need teammate emails now—invitations become available after
                  verified payment.
                </p>
              </div>

              <div>
                <label
                  htmlFor="registration-team-name"
                  className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#1e2436]/80"
                >
                  <span>Team name</span>
                  <span className="text-[11px] text-[#1e2436]/50">Optional</span>
                </label>
                <input
                  id="registration-team-name"
                  type="text"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g., Desert Coders"
                  maxLength={MAX_TEAM_NAME_LENGTH + 1}
                  className="w-full rounded-xl border border-[#b8532a]/25 bg-[#fbf4e9]/70 px-4 py-2.5 text-sm text-[#1e2436] placeholder:text-[#1e2436]/40 transition focus:border-[#b8532a] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#b8532a]/20"
                />
                {showErrors && teamNameError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                    {teamNameError}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <label
                      htmlFor="intended-team-size"
                      className="text-sm font-semibold text-[#1e2436]"
                    >
                      Intended total team size
                    </label>
                    <p className="mt-0.5 text-xs text-[#1e2436]/65">
                      Leader counts as 1 seat · allowed: {event.minTeamSize}–
                      {event.maxTeamSize}
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-3 rounded-full border border-[#b8532a]/30 bg-white px-2 py-1">
                    <button
                      type="button"
                      onClick={() =>
                        setIntendedTeamSize((s) =>
                          Math.max(event.minTeamSize, s - 1),
                        )
                      }
                      disabled={intendedTeamSize <= event.minTeamSize}
                      aria-label="Decrease team size"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold text-[#8f391b] transition hover:bg-[#efe0c8] disabled:opacity-35"
                    >
                      −
                    </button>
                    <span
                      id="intended-team-size"
                      className="min-w-[2.5rem] text-center font-serif text-2xl font-semibold tabular-nums text-[#1e2436]"
                    >
                      {intendedTeamSize}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setIntendedTeamSize((s) =>
                          Math.min(event.maxTeamSize, s + 1),
                        )
                      }
                      disabled={intendedTeamSize >= event.maxTeamSize}
                      aria-label="Increase team size"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold text-[#8f391b] transition hover:bg-[#efe0c8] disabled:opacity-35"
                    >
                      +
                    </button>
                  </div>
                </div>

                {showErrors && sizeError && (
                  <p role="alert" className="mt-2 text-xs font-medium text-red-700">
                    {sizeError}
                  </p>
                )}

                <p className="mt-4 rounded-xl border border-[#b8532a]/15 bg-[#efe0c8]/40 px-3.5 py-2.5 text-xs leading-relaxed text-[#1e2436]/75">
                  {event.registrationType === 'per_user_team'
                    ? `Total fee multiplies the per-user rate by ${intendedTeamSize} seats (leader included). After payment verification, you can invite ${intendedTeamSize - 1} ${intendedTeamSize - 1 === 1 ? 'teammate' : 'teammates'}.`
                    : `Flat team fee covers all ${intendedTeamSize} declared seats (leader included). After payment verification, you can invite ${intendedTeamSize - 1} ${intendedTeamSize - 1 === 1 ? 'teammate' : 'teammates'}.`}
                </p>
              </div>
            </section>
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
                  ? 'Zero registration fee. Confirmed immediately upon submission.'
                  : 'Fixed individual entry fee for your selected audience.'}
              </p>
            </section>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] px-6 py-4">
            <p className="text-xs text-[#1e2436]/70">
              Continue to review your team size, pricing, and registration terms.
            </p>
            <button
              type="button"
              onClick={() => {
                setShowErrors(true);
                if (isDetailsValid) setCurrentStep('review');
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#8f391b]"
            >
              <span>Review Registration</span>
            </button>
          </div>
        </>
      ) : (
        <section className="space-y-6 rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] p-6 sm:p-8">
          <div className="border-b border-[#b8532a]/15 pb-4">
            <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8f391b]">
              Step 02 · Review &amp; Submit
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1e2436]">
              Review your registration
            </h2>
          </div>

          <dl className="grid gap-4 rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/80 p-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
                Event Name
              </dt>
              <dd className="mt-1 font-semibold text-[#1e2436]">{event.title}</dd>
            </div>
            {isTeam && (
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
                  Team Name
                </dt>
                <dd className="mt-1 font-medium text-[#1e2436]">
                  {teamName.trim() || 'Not specified'}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
                Intended Team Size
              </dt>
              <dd className="mt-1 font-semibold tabular-nums text-[#1e2436]">
                {intendedTeamSize}{' '}
                {intendedTeamSize === 1 ? 'member' : 'members'} (leader included)
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80">
                Total Amount
              </dt>
              <dd className="mt-1 font-serif text-2xl font-semibold tabular-nums text-[#1e2436]">
                {breakdown.formattedTotal}
              </dd>
            </div>
          </dl>

          {audience === 'outhouse' && (
            <div className="rounded-2xl border border-[#b8532a]/20 bg-[#efe0c8]/40 p-4">
              <label
                htmlFor="ca-referral-code"
                className="flex items-center justify-between text-xs font-semibold text-[#1e2436]"
              >
                <span>Campus Ambassador Referral Code</span>
                <span className="font-normal text-[#1e2436]/55">Optional</span>
              </label>
              <input
                id="ca-referral-code"
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                maxLength={MAX_REFERRAL_CODE_LENGTH + 1}
                placeholder="e.g., ONO27-CA104"
                className="mt-2 w-full rounded-xl border border-[#b8532a]/25 bg-white px-3.5 py-2.5 text-sm uppercase tracking-wide text-[#1e2436]"
              />
              {referralError && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                  {referralError}
                </p>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-[#b8532a]/15 bg-[#fbf4e9]/70 px-4 py-3 text-xs leading-relaxed text-[#1e2436]/75">
            <p className="font-semibold text-[#1e2436]">Registration terms</p>
            <p className="mt-1">
              {isTeam
                ? 'Intended team size and pricing are locked after payment verification. Teammate invitations unlock once payment is verified (or immediately for zero-cost teams). Each participant may join only one team per event.'
                : 'Your registration is linked to your verified participant account.'}
            </p>
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-red-600/25 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
            >
              {submitError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#b8532a]/15 pt-5">
            <button
              type="button"
              onClick={() => setCurrentStep('details')}
              disabled={isSubmitting}
              className="rounded-full border border-[#b8532a]/40 px-5 py-2.5 text-sm font-medium text-[#8f391b] transition hover:bg-[#efe0c8] disabled:opacity-50"
            >
              Back to Edit
            </button>
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={isSubmitting}
              className="rounded-full bg-[#b8532a] px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#8f391b] disabled:opacity-60"
            >
              {isSubmitting ? 'Submitting…' : 'Create Registration'}
            </button>
          </div>
        </section>
      )}
    </RegistrationLayout>
  );
}
