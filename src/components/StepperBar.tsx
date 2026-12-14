import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { LanguageId, WorkflowStep } from '../types/studio';
import { getStrings } from '../utils/i18n';

interface StepperBarProps {
  language: LanguageId;
  currentStep: WorkflowStep;
  completedSteps: WorkflowStep[];
  onSelectStep: (step: WorkflowStep) => void;
}

const STEP_NUMBERS: WorkflowStep[] = [1, 2, 3, 4, 5, 6];

export function StepperBar({
  language,
  currentStep,
  completedSteps,
  onSelectStep,
}: StepperBarProps) {
  const s = getStrings(language);

  return (
    <nav
      aria-label="Workflow steps"
      className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/80"
    >
      <div className="mx-auto flex max-w-[1440px] items-center gap-2 overflow-x-auto px-4 py-3 lg:px-6">
        {STEP_NUMBERS.map((stepNum, idx) => {
          const isActive = currentStep === stepNum;
          const isCompleted = completedSteps.includes(stepNum) && !isActive;

          return (
            <div key={stepNum} className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSelectStep(stepNum)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : isCompleted
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                      : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-mono-tabular ${
                    isActive
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : isCompleted
                        ? 'bg-[var(--success)] text-white'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {isCompleted ? <Check className="h-3 w-3" /> : stepNum}
                </span>
                <span>{s.steps[stepNum]}</span>
              </button>

              {idx < STEP_NUMBERS.length - 1 &&
                (language === 'ar' ? (
                  <ArrowLeft className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                ))}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
