export type RegistrationStep = 'details' | 'review';

interface RegistrationStepsProps {
  currentStep: RegistrationStep;
  onStepSelect?: (step: RegistrationStep) => void;
  canOpenReview?: boolean;
}

const STEPS: readonly { id: RegistrationStep; number: string; label: string }[] = [
  { id: 'details', number: '01', label: 'Registration Details' },
  { id: 'review', number: '02', label: 'Review & Fee Summary' },
];

export function RegistrationSteps({
  currentStep,
  onStepSelect,
  canOpenReview = false,
}: RegistrationStepsProps) {
  return (
    <nav aria-label="Registration progress" className="w-full">
      <ol className="grid grid-cols-2 gap-3 sm:gap-4">
        {STEPS.map((step) => {
          const isCurrent = step.id === currentStep;
          const isCompleted =
            step.id === 'details' && currentStep === 'review';
          const isClickable =
            Boolean(onStepSelect) &&
            (step.id === 'details' || (step.id === 'review' && canOpenReview));

          return (
            <li key={step.id}>
              <button
                type="button"
                disabled={!isClickable}
                aria-current={isCurrent ? 'step' : undefined}
                onClick={() => isClickable && onStepSelect?.(step.id)}
                className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f391b] ${
                  isCurrent
                    ? 'border-[#b8532a] bg-[#fffaf2] shadow-[0_8px_24px_-16px_rgba(143,57,27,0.4)]'
                    : isCompleted
                      ? 'border-[#b8532a]/35 bg-[#efe0c8]/55 hover:bg-[#efe0c8]/80'
                      : 'border-[#b8532a]/15 bg-[#fbf4e9]/70 text-[#1e2436]/55'
                } ${isClickable ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition ${
                    isCurrent
                      ? 'bg-[#b8532a] text-white'
                      : isCompleted
                        ? 'bg-[#8f391b]/15 text-[#8f391b]'
                        : 'bg-[#efe0c8] text-[#1e2436]/55'
                  }`}
                >
                  {isCompleted ? (
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M4.5 10.5l3.5 3.5 7.5-7.5" />
                    </svg>
                  ) : (
                    step.number
                  )}
                </span>
                <div className="min-w-0">
                  <p
                    className={`truncate text-xs font-semibold tracking-[0.04em] uppercase ${
                      isCurrent ? 'text-[#8f391b]' : 'text-[#1e2436]/60'
                    }`}
                  >
                    Step {step.number}
                  </p>
                  <p
                    className={`truncate text-sm font-medium ${
                      isCurrent ? 'text-[#1e2436]' : 'text-[#1e2436]/75'
                    }`}
                  >
                    {step.label}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
