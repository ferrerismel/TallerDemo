import { Check } from 'lucide-react';
import { WORKFLOW_STAGES, type WorkflowStage } from '../../models/types';
import { useI18n } from '../../i18n/useI18n';
import { cn } from '../../utils/cn';

export function WorkflowStepper({
  currentStage,
  onSelectStage,
}: {
  currentStage: WorkflowStage;
  onSelectStage?: (stage: WorkflowStage) => void;
}) {
  const { tStage } = useI18n();
  const currentIdx = WORKFLOW_STAGES.indexOf(currentStage);

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="flex min-w-[820px] items-center justify-between gap-1">
        {WORKFLOW_STAGES.map((stage, idx) => {
          const isCompleted = idx < currentIdx;
          const isCurrent = idx === currentIdx;
          return (
            <button
              key={stage}
              type="button"
              onClick={onSelectStage ? () => onSelectStage(stage) : undefined}
              className={cn(
                'group relative flex flex-1 flex-col items-center gap-1.5 px-1 py-2 text-center transition-colors rounded-md',
                onSelectStage ? 'cursor-pointer hover:bg-slate-50' : 'cursor-default'
              )}
              title={tStage(stage)}
            >
              {/* Connecting bar */}
              {idx > 0 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute top-[21px] right-1/2 h-[2px] w-full -translate-y-1/2',
                    idx <= currentIdx ? 'bg-[#1D4ED8]' : 'bg-slate-200'
                  )}
                />
              )}
              <span
                className={cn(
                  'relative z-10 flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums transition-colors',
                  isCompleted && 'border-[#1D4ED8] bg-[#1D4ED8] text-white',
                  isCurrent && 'border-[#0B1F3A] bg-[#0B1F3A] text-white ring-4 ring-blue-100',
                  !isCompleted && !isCurrent && 'border-slate-300 bg-white text-slate-500 group-hover:border-slate-400'
                )}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : idx + 1}
              </span>
              <span
                className={cn(
                  'text-[11px] leading-tight whitespace-nowrap',
                  isCurrent && 'font-semibold text-[#0B1F3A]',
                  isCompleted && 'font-medium text-blue-700',
                  !isCompleted && !isCurrent && 'text-slate-500'
                )}
              >
                {tStage(stage)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
