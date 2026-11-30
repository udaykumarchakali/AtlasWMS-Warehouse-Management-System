import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  detail: string;
  icon?: ReactNode;
}

export function StatCard({ label, value, detail, icon }: StatCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-slate-600">{label}</span>
        {icon ? <span className="text-slate-400 shrink-0">{icon}</span> : null}
      </div>
      <div>
        <div className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums font-mono">
          {value}
        </div>
        <p className="mt-1.5 text-xs text-slate-500 tabular-nums">{detail}</p>
      </div>
    </div>
  );
}
