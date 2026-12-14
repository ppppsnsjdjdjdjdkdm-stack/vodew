import { ArrowLeft, Check } from 'lucide-react';
import type { WorkflowStep } from '../types/studio';

interface StepperBarProps {
  currentStep: WorkflowStep;
  completedSteps: WorkflowStep[];
  onSelectStep: (step: WorkflowStep) => void;
}

const STEPS: Array<{ step: WorkflowStep; label: string }> = [
  { step: 1, label: 'الفكرة والسكريبت' },
  { step: 2, label: 'الصوت والتوقيت' },
  { step: 3, label: 'هندسة المشاهد' },
  { step: 4, label: 'مشاهد التكوين' },
  { step: 5, label: 'المؤثرات الصوتية' },
  { step: 6, label: 'التصدير' },
];

export function StepperBar({
  currentStep,
  completedSteps,
  onSelectStep,
}: StepperBarProps) {
  return (
    <nav
      aria-label="خطوات العمل"
      className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/80"
    >
      <div className="mx-auto flex max-w-[1440px] items-center gap-2 overflow-x-auto px-4 py-3 lg:px-6">
        {STEPS.map((item, idx) => {
          const isActive = currentStep === item.step;
          const isCompleted = completedSteps.includes(item.step) && !isActive;

          return (
            <div key={item.step} className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSelectStep(item.step)}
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
                  {isCompleted ? <Check className="h-3 w-3" /> : item.step}
                </span>
                <span>{item.label}</span>
              </button>

              {idx < STEPS.length - 1 && (
                <ArrowLeft className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
              )}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
