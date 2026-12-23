interface EventsEmptyStateProps {
  kind: 'empty' | 'no-results';
  searchQuery?: string;
  onResetFilters?: () => void;
}

export function EventsEmptyState({
  kind,
  searchQuery,
  onResetFilters,
}: EventsEmptyStateProps) {
  const isNoResults = kind === 'no-results';

  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-[#b8532a]/20 bg-gradient-to-b from-[#fffaf2] to-[#efe0c8]/60 px-6 py-16 text-center sm:px-12"
      role="status"
      aria-live="polite"
    >
      <div
        className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#b8532a]/25 bg-[#fbf4e9] text-[#8f391b]"
        aria-hidden="true"
      >
        <svg
          className="h-6 w-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {isNoResults ? (
            <>
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.2" y2="16.2" />
              <line x1="8.5" y1="11" x2="13.5" y2="11" />
            </>
          ) : (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M2 18c4-3 8-3 10 0s6 3 10 0" />
              <path d="M12 3v2" />
            </>
          )}
        </svg>
      </div>

      <h3 className="font-serif text-2xl font-semibold tracking-tight text-[#1e2436]">
        {isNoResults ? 'No matching events across the dunes' : 'The festival schedule is unfolding'}
      </h3>

      <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#1e2436]/75">
        {isNoResults
          ? searchQuery
            ? `No events matched “${searchQuery}” with the selected filters. Try adjusting your search term or clearing a filter.`
            : 'No events match your current combination of category, pricing, and participation mode filters.'
          : 'No events are currently published. Check back soon as competitions, workshops, and flagship stage events go live.'}
      </p>

      {isNoResults && onResetFilters && (
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#b8532a] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#8f391b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
        >
          Clear all filters
        </button>
      )}
    </div>
  );
}
