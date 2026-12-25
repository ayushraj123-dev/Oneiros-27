import {
  MAX_TEAM_NAME_LENGTH,
  type TeammateBounds,
  type TeammateDraft,
  type TeammatesValidationResult,
} from './registration-validation';
import { TeammateField } from './teammate-field';

interface TeamRegistrationFormProps {
  teamName: string;
  teamNameError: string | null;
  teammates: readonly TeammateDraft[];
  bounds: TeammateBounds;
  validation: TeammatesValidationResult;
  showErrors: boolean;
  onTeamNameChange: (value: string) => void;
  onAddTeammate: () => void;
  onTeammateChange: (id: string, field: 'name' | 'email', value: string) => void;
  onRemoveTeammate: (id: string) => void;
}

export function TeamRegistrationForm({
  teamName,
  teamNameError,
  teammates,
  bounds,
  validation,
  showErrors,
  onTeamNameChange,
  onAddTeammate,
  onTeammateChange,
  onRemoveTeammate,
}: TeamRegistrationFormProps) {
  const totalMembers = 1 + teammates.length;
  const canAdd = teammates.length < bounds.maxAdditional;
  const canRemove = teammates.length > bounds.minAdditional;
  const remainingSlots = Math.max(0, bounds.maxAdditional - teammates.length);

  return (
    <section
      aria-labelledby="team-registration-heading"
      className="space-y-6 rounded-3xl border border-[#b8532a]/20 bg-[#fffaf2] p-6 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8f391b]">
            Team Roster
          </p>
          <h2
            id="team-registration-heading"
            className="mt-1 font-serif text-xl font-semibold tracking-tight text-[#1e2436]"
          >
            Team Name &amp; Teammates
          </h2>
          <p className="mt-1 text-xs text-[#1e2436]/70">
            Team size: {bounds.minTotalMembers}–{bounds.maxTotalMembers} members
            total (you as team leader are counted as 1).
          </p>
        </div>

        <span className="inline-flex items-center rounded-full bg-[#efe0c8] px-3 py-1 text-xs font-semibold tabular-nums text-[#8f391b]">
          {totalMembers} / {bounds.maxTotalMembers} members
        </span>
      </div>

      {/* Optional Team Name */}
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
          onChange={(e) => onTeamNameChange(e.target.value)}
          placeholder="e.g., Desert Coders"
          maxLength={MAX_TEAM_NAME_LENGTH + 1}
          aria-invalid={Boolean(showErrors && teamNameError)}
          aria-describedby={
            showErrors && teamNameError ? 'team-name-error' : undefined
          }
          className={`w-full rounded-xl border bg-[#fbf4e9]/70 px-4 py-2.5 text-sm text-[#1e2436] placeholder:text-[#1e2436]/40 transition focus:bg-white focus:outline-none focus:ring-2 ${
            showErrors && teamNameError
              ? 'border-red-600/60 focus:border-red-600 focus:ring-red-600/15'
              : 'border-[#b8532a]/25 focus:border-[#b8532a] focus:ring-[#b8532a]/20'
          }`}
        />
        {showErrors && teamNameError && (
          <p
            id="team-name-error"
            role="alert"
            className="mt-1.5 text-xs font-medium text-red-700"
          >
            {teamNameError}
          </p>
        )}
      </div>

      {/* Form-level team-size error */}
      {showErrors && validation.formError && (
        <div
          role="alert"
          className="rounded-xl border border-red-600/25 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
        >
          {validation.formError}
        </div>
      )}

      {/* Dynamic Teammate Fields */}
      <div className="space-y-3">
        {teammates.map((member, index) => (
          <TeammateField
            key={member.id}
            index={index}
            teammate={member}
            errors={validation.fieldErrors[member.id]}
            showErrors={showErrors}
            canRemove={canRemove}
            onChange={onTeammateChange}
            onRemove={onRemoveTeammate}
          />
        ))}
      </div>

      {/* Add Teammate Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#b8532a]/15 pt-4">
        <button
          type="button"
          onClick={onAddTeammate}
          disabled={!canAdd}
          className="inline-flex items-center gap-2 rounded-full border border-[#b8532a]/40 bg-[#fbf4e9] px-4 py-2 text-sm font-medium text-[#8f391b] transition hover:bg-[#efe0c8] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b]"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M10 4v12M4 10h12" />
          </svg>
          <span>Add Teammate</span>
        </button>

        <p className="text-xs text-[#1e2436]/60 tabular-nums">
          {canAdd
            ? `${remainingSlots} ${
                remainingSlots === 1 ? 'spot' : 'spots'
              } remaining in team`
            : 'Maximum team size reached'}
        </p>
      </div>
    </section>
  );
}
