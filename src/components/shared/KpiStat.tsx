import { cn } from '../../utils/cn';
import type { LucideIcon } from 'lucide-react';

export function KpiStat({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'blue',
  onClick,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: LucideIcon;
  tone?: 'blue' | 'navy' | 'green' | 'amber' | 'red';
  onClick?: () => void;
}) {
  const iconTone = {
    blue: 'bg-blue-50 text-blue-700',
    navy: 'bg-slate-100 text-[#0B1F3A]',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
  };

  const Comp = onClick ? 'button' : 'div';

  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'w-full text-left rounded-lg border border-slate-200/90 bg-white px-4 py-4 transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.03)]',
        onClick && 'hover:border-blue-300 hover:bg-slate-50/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 truncate">{label}</p>
          <p className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
        </div>
        <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-md', iconTone[tone])}>
          <Icon className="h-4.5 w-4.5" strokeWidth={1.9} />
        </div>
      </div>
      {subtext && <p className="mt-2 text-[11px] text-slate-500 truncate">{subtext}</p>}
    </Comp>
  );
}
