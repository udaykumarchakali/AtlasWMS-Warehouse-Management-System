import { ArrowLeftRight, CheckCircle2, Package } from 'lucide-react';

interface WarehouseLegendProps {
  freeCount: number;
  occupiedCount: number;
}

export function WarehouseLegend({ freeCount, occupiedCount }: WarehouseLegendProps) {
  return (
    <div
      aria-label="Warehouse map legend"
      className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-700"
    >
      <div className="inline-flex items-center gap-2">
        <span
          className="w-6 h-6 rounded border border-emerald-300 bg-emerald-50 flex items-center justify-center text-emerald-700 shrink-0"
          aria-hidden="true"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
        </span>
        <span className="font-medium text-slate-900">Free</span>
        <span className="text-slate-500 font-mono tabular-nums">({freeCount})</span>
      </div>

      <div className="inline-flex items-center gap-2">
        <span
          className="w-6 h-6 rounded border border-red-300 bg-red-50 flex items-center justify-center text-red-700 shrink-0"
          aria-hidden="true"
        >
          <Package className="w-3.5 h-3.5" />
        </span>
        <span className="font-medium text-slate-900">Occupied</span>
        <span className="text-slate-500 font-mono tabular-nums">({occupiedCount})</span>
      </div>

      <div className="inline-flex items-center gap-2">
        <span
          className="w-6 h-6 rounded border border-slate-900 bg-slate-900 flex items-center justify-center text-white shrink-0"
          aria-hidden="true"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
        </span>
        <span className="font-medium text-slate-900">Transfer Point</span>
        <span className="text-slate-500 font-mono">(A1)</span>
      </div>
    </div>
  );
}
