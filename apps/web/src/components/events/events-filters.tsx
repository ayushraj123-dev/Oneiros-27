'use client';

import type { EventCategory } from '@oneiros/shared';
import { getCategoryLabel } from './event-utils';

export type CategoryFilter = EventCategory | 'all';
export type PricingFilter = 'all' | 'free' | 'paid';
export type ModeFilter = 'all' | 'solo' | 'team';

interface EventsFiltersProps {
  category: CategoryFilter;
  pricing: PricingFilter;
  mode: ModeFilter;
  search: string;
  categoryCounts: Record<CategoryFilter, number>;
  resultCount: number;
  totalCount: number;
  onCategoryChange: (next: CategoryFilter) => void;
  onPricingChange: (next: PricingFilter) => void;
  onModeChange: (next: ModeFilter) => void;
  onSearchChange: (next: string) => void;
  onReset: () => void;
}

const CATEGORY_TABS: readonly { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'All Events' },
  { value: 'technical', label: 'Technical' },
  { value: 'cultural', label: 'Cultural' },
  { value: 'other', label: 'Other' },
];

const PRICING_OPTIONS: readonly { value: PricingFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'free', label: 'Free' },
  { value: 'paid', label: 'Paid' },
];

const MODE_OPTIONS: readonly { value: ModeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'solo', label: 'Solo' },
  { value: 'team', label: 'Team' },
];

export function EventsFilters({
  category,
  pricing,
  mode,
  search,
  categoryCounts,
  resultCount,
  totalCount,
  onCategoryChange,
  onPricingChange,
  onModeChange,
  onSearchChange,
  onReset,
}: EventsFiltersProps) {
  const hasActiveFilters =
    category !== 'all' ||
    pricing !== 'all' ||
    mode !== 'all' ||
    search.trim().length > 0;

  return (
    <div className="space-y-4 rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2]/90 p-4 shadow-[0_12px_36px_-26px_rgba(143,57,27,0.3)] backdrop-blur-sm sm:p-5">
      {/* Category Navigation Tabs */}
      <nav
        aria-label="Event categories"
        className="flex flex-wrap items-center gap-2 border-b border-[#b8532a]/12 pb-4"
      >
        {CATEGORY_TABS.map((tab) => {
          const active = category === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => onCategoryChange(tab.value)}
              aria-pressed={active}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b] ${
                active
                  ? 'bg-[#1e2436] text-[#fbf4e9] shadow-sm'
                  : 'border border-[#b8532a]/20 bg-[#fbf4e9] text-[#1e2436]/80 hover:border-[#b8532a]/45 hover:text-[#1e2436]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none ${
                  active
                    ? 'bg-[#fbf4e9]/20 text-[#fbf4e9]'
                    : 'bg-[#efe0c8] text-[#8f391b]'
                }`}
              >
                {categoryCounts[tab.value]}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Search & Facet Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search Input */}
        <div className="relative flex-1 lg:max-w-md">
          <label htmlFor="events-search" className="sr-only">
            Search events by name, description, or venue
          </label>
          <svg
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8f391b]/70"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="9" cy="9" r="6" />
            <path d="M17 17l-3.5-3.5" />
          </svg>
          <input
            id="events-search"
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search events, venues, or keywords…"
            className="w-full rounded-full border border-[#b8532a]/25 bg-[#fbf4e9] py-2.5 pr-10 pl-10 text-sm text-[#1e2436] placeholder:text-[#1e2436]/45 transition focus:border-[#b8532a] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#b8532a]/20"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-[#1e2436]/55 transition hover:bg-[#efe0c8] hover:text-[#1e2436] focus-visible:outline-2 focus-visible:outline-[#8f391b]"
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          )}
        </div>

        {/* Pricing & Mode Segmented Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              id="pricing-filter-label"
              className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80"
            >
              Fee
            </span>
            <div
              role="group"
              aria-labelledby="pricing-filter-label"
              className="inline-flex rounded-full border border-[#b8532a]/20 bg-[#fbf4e9] p-1"
            >
              {PRICING_OPTIONS.map((opt) => {
                const active = pricing === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onPricingChange(opt.value)}
                    aria-pressed={active}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8f391b] ${
                      active
                        ? 'bg-[#b8532a] text-white shadow-xs'
                        : 'text-[#1e2436]/75 hover:text-[#1e2436]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              id="mode-filter-label"
              className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8f391b]/80"
            >
              Mode
            </span>
            <div
              role="group"
              aria-labelledby="mode-filter-label"
              className="inline-flex rounded-full border border-[#b8532a]/20 bg-[#fbf4e9] p-1"
            >
              {MODE_OPTIONS.map((opt) => {
                const active = mode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onModeChange(opt.value)}
                    aria-pressed={active}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8f391b] ${
                      active
                        ? 'bg-[#b8532a] text-white shadow-xs'
                        : 'text-[#1e2436]/75 hover:text-[#1e2436]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Results summary & active filter chips */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
        <p className="text-[#1e2436]/70" aria-live="polite">
          Showing{' '}
          <span className="font-semibold tabular-nums text-[#1e2436]">
            {resultCount}
          </span>{' '}
          of{' '}
          <span className="font-semibold tabular-nums text-[#1e2436]">
            {totalCount}
          </span>{' '}
          {totalCount === 1 ? 'event' : 'events'}
        </p>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2">
            {category !== 'all' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#efe0c8] px-2.5 py-0.5 font-medium text-[#8f391b]">
                {getCategoryLabel(category)}
              </span>
            )}
            {pricing !== 'all' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#efe0c8] px-2.5 py-0.5 font-medium text-[#8f391b] capitalize">
                {pricing}
              </span>
            )}
            {mode !== 'all' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#efe0c8] px-2.5 py-0.5 font-medium text-[#8f391b] capitalize">
                {mode}
              </span>
            )}
            <button
              type="button"
              onClick={onReset}
              className="font-semibold text-[#8f391b] underline decoration-[#b8532a]/40 underline-offset-2 transition hover:text-[#b8532a] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-[#8f391b]"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
