import { Cpu } from 'lucide-react';
import { SHUTTLE_STATE_META } from '../../styles/theme';
import type { ShuttleUnit } from '../../types/wms';
import { StatusText } from '../ui/StatusText';
import { BatteryProgressBar } from './BatteryProgressBar';

interface ShuttleCardProps {
  shuttle: ShuttleUnit;
}

export function ShuttleCard({ shuttle }: ShuttleCardProps) {
  const statusMeta = SHUTTLE_STATE_META[shuttle.state];

  return (
    <article className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-md bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
            <Cpu className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-mono text-sm font-semibold text-slate-900">
              {shuttle.id}
            </h2>
            <p className="text-xs text-slate-500 truncate">{shuttle.name}</p>
          </div>
        </div>

        <StatusText label={statusMeta.label} tone={statusMeta.tone} />
      </div>

      <BatteryProgressBar
        percent={shuttle.batteryPercent}
        label="Battery Level"
      />

      <dl className="pt-3 border-t border-slate-200 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <div>
          <dt className="text-slate-500">Assigned Aisle</dt>
          <dd className="mt-0.5 font-medium text-slate-800 truncate">
            {shuttle.aisleAssignment}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Current Position</dt>
          <dd className="mt-0.5 font-mono font-medium text-slate-800 truncate">
            {shuttle.currentLocation}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Carrying Pallet</dt>
          <dd className="mt-0.5 font-mono text-slate-700 truncate">
            {shuttle.carryingPalletId ?? 'Empty'}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Cycles Today</dt>
          <dd className="mt-0.5 font-mono text-slate-700 tabular-nums">
            {shuttle.cyclesToday}
          </dd>
        </div>
      </dl>
    </article>
  );
}
