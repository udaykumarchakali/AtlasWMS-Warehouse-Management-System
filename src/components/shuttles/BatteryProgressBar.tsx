interface BatteryProgressBarProps {
  percent: number;
  compact?: boolean;
  label?: string;
}

export function BatteryProgressBar({
  percent,
  compact = false,
  label = 'Battery level',
}: BatteryProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, percent));

  const fillColorClass =
    clamped <= 20
      ? 'bg-red-600'
      : clamped <= 40
        ? 'bg-amber-500'
        : 'bg-emerald-600';

  if (compact) {
    return (
      <div className="inline-flex items-center gap-2.5 justify-end">
        <div
          role="progressbar"
          aria-label={label}
          aria-valuenow={clamped}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-24 h-2 bg-slate-100 border border-slate-200 rounded-sm overflow-hidden"
        >
          <div
            className={`h-full ${fillColorClass}`}
            style={{ width: `${clamped}%` }}
          />
        </div>
        <span className="font-mono text-xs font-medium text-slate-800 tabular-nums w-9 text-right">
          {clamped}%
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-500">{label}</span>
        <span className="font-mono font-semibold text-slate-900 tabular-nums">
          {clamped}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="w-full h-2.5 bg-slate-100 border border-slate-200 rounded-sm overflow-hidden"
      >
        <div
          className={`h-full ${fillColorClass}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
