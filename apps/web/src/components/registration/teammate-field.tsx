import type { TeammateDraft, TeammateFieldErrors } from './registration-validation';

interface TeammateFieldProps {
  index: number;
  teammate: TeammateDraft;
  errors?: TeammateFieldErrors;
  showErrors: boolean;
  canRemove: boolean;
  onChange: (id: string, field: 'name' | 'email', value: string) => void;
  onRemove: (id: string) => void;
}

export function TeammateField({
  index,
  teammate,
  errors,
  showErrors,
  canRemove,
  onChange,
  onRemove,
}: TeammateFieldProps) {
  const nameId = `teammate-name-${teammate.id}`;
  const emailId = `teammate-email-${teammate.id}`;
  const nameErrorId = `${nameId}-error`;
  const emailErrorId = `${emailId}-error`;

  const nameError = showErrors ? errors?.name : undefined;
  const emailError = showErrors ? errors?.email : undefined;

  return (
    <div className="rounded-2xl border border-[#b8532a]/20 bg-[#fbf4e9]/80 p-4 transition hover:border-[#b8532a]/35">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-[0.06em] uppercase text-[#8f391b]">
          Teammate {index + 1}
        </span>

        <button
          type="button"
          onClick={() => onRemove(teammate.id)}
          disabled={!canRemove}
          aria-label={`Remove teammate ${index + 1}`}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#8f391b] transition hover:bg-[#efe0c8] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
        >
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
          <span>Remove</span>
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={nameId}
            className="mb-1.5 block text-xs font-medium text-[#1e2436]/80"
          >
            Full name
          </label>
          <input
            id={nameId}
            type="text"
            value={teammate.name}
            onChange={(e) => onChange(teammate.id, 'name', e.target.value)}
            placeholder="Teammate name"
            maxLength={120}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? nameErrorId : undefined}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#1e2436] placeholder:text-[#1e2436]/40 transition focus:outline-none focus:ring-2 ${
              nameError
                ? 'border-red-600/60 focus:border-red-600 focus:ring-red-600/15'
                : 'border-[#b8532a]/25 focus:border-[#b8532a] focus:ring-[#b8532a]/20'
            }`}
          />
          {nameError && (
            <p
              id={nameErrorId}
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-700"
            >
              {nameError}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={emailId}
            className="mb-1.5 block text-xs font-medium text-[#1e2436]/80"
          >
            Email address
          </label>
          <input
            id={emailId}
            type="email"
            value={teammate.email}
            onChange={(e) => onChange(teammate.id, 'email', e.target.value)}
            placeholder="teammate@example.com"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? emailErrorId : undefined}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#1e2436] placeholder:text-[#1e2436]/40 transition focus:outline-none focus:ring-2 ${
              emailError
                ? 'border-red-600/60 focus:border-red-600 focus:ring-red-600/15'
                : 'border-[#b8532a]/25 focus:border-[#b8532a] focus:ring-[#b8532a]/20'
            }`}
          />
          {emailError && (
            <p
              id={emailErrorId}
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-700"
            >
              {emailError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
