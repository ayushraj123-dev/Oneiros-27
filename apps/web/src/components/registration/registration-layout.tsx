import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  CategoryBadge,
  EventArtwork,
  formatTeamSize,
  getAudienceLabel,
  getRegistrationTypeLabel,
  RegistrationModeBadges,
  TierBadge,
} from '@/components/events';
import type { AudienceType, EventDetail } from '@oneiros/shared';
import { DevPreviewBanner } from './registration-access-state';
import { RegistrationSteps, type RegistrationStep } from './registration-steps';

interface RegistrationLayoutProps {
  event: EventDetail;
  audience: AudienceType;
  currentStep: RegistrationStep;
  canOpenReview: boolean;
  showDevBanner: boolean;
  onStepSelect: (step: RegistrationStep) => void;
  summary: ReactNode;
  children: ReactNode;
}

export function RegistrationLayout({
  event,
  audience,
  currentStep,
  canOpenReview,
  showDevBanner,
  onStepSelect,
  summary,
  children,
}: RegistrationLayoutProps) {
  return (
    <div className="space-y-8">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="text-sm text-[#1e2436]/70">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link
              href="/events"
              className="font-medium text-[#8f391b] transition hover:text-[#b8532a] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
            >
              Events
            </Link>
          </li>
          <li aria-hidden="true" className="text-[#b8532a]/40">
            /
          </li>
          <li>
            <Link
              href={`/events/${event.slug}`}
              className="font-medium text-[#8f391b] transition hover:text-[#b8532a] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
            >
              {event.title}
            </Link>
          </li>
          <li aria-hidden="true" className="text-[#b8532a]/40">
            /
          </li>
          <li className="font-medium text-[#1e2436]" aria-current="page">
            Register
          </li>
        </ol>
      </nav>

      {showDevBanner && <DevPreviewBanner />}

      {/* Compact Event Context Banner */}
      <header className="overflow-hidden rounded-[2rem] border border-[#b8532a]/25 bg-[#fffaf2] shadow-[0_18px_48px_-30px_rgba(143,57,27,0.32)]">
        <div className="grid sm:grid-cols-12">
          <div className="relative h-40 sm:col-span-4 sm:h-auto lg:col-span-3">
            <EventArtwork
              title={event.title}
              category={event.category}
              tier={event.tier}
              bannerUrl={event.bannerUrl}
              className="h-full w-full"
            />
          </div>

          <div className="flex flex-col justify-between gap-4 p-6 sm:col-span-8 lg:col-span-9">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <TierBadge tier={event.tier} />
                <CategoryBadge category={event.category} />
                <RegistrationModeBadges
                  registrationType={event.registrationType}
                />
              </div>

              <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#1e2436]">
                Register for {event.title}
              </h1>
            </div>

            <dl className="flex flex-wrap gap-x-8 gap-y-2 border-t border-[#b8532a]/15 pt-4 text-xs text-[#1e2436]/75">
              <div>
                <dt className="font-semibold uppercase tracking-[0.08em] text-[#8f391b]/80">
                  Format
                </dt>
                <dd className="mt-0.5 font-medium text-[#1e2436]">
                  {getRegistrationTypeLabel(event.registrationType)}
                </dd>
              </div>
              <div>
                <dt className="font-semibold uppercase tracking-[0.08em] text-[#8f391b]/80">
                  Team Size
                </dt>
                <dd className="mt-0.5 font-medium text-[#1e2436]">
                  {formatTeamSize(event.minTeamSize, event.maxTeamSize)}
                </dd>
              </div>
              <div>
                <dt className="font-semibold uppercase tracking-[0.08em] text-[#8f391b]/80">
                  Audience
                </dt>
                <dd className="mt-0.5 font-medium text-[#1e2436]">
                  {getAudienceLabel(audience)}
                </dd>
              </div>
              {event.venueName && (
                <div>
                  <dt className="font-semibold uppercase tracking-[0.08em] text-[#8f391b]/80">
                    Venue
                  </dt>
                  <dd className="mt-0.5 font-medium text-[#1e2436]">
                    {event.venueName}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </header>

      <RegistrationSteps
        currentStep={currentStep}
        canOpenReview={canOpenReview}
        onStepSelect={onStepSelect}
      />

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">{children}</div>
        <div className="lg:col-span-4">{summary}</div>
      </div>
    </div>
  );
}
