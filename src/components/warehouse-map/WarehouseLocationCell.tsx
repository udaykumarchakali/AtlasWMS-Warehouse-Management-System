import { ArrowLeftRight, CheckCircle2, Package } from 'lucide-react';
import type { WarehouseGridLocation } from '../../types/wms';

interface WarehouseLocationCellProps {
  location: WarehouseGridLocation;
  isSelected: boolean;
  onSelect: (location: WarehouseGridLocation) => void;
}

export function WarehouseLocationCell({
  location,
  isSelected,
  onSelect,
}: WarehouseLocationCellProps) {
  const isTransfer = location.status === 'transfer';
  const isOccupied = location.status === 'occupied';

  const containerStyle = isTransfer
    ? 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
    : isOccupied
      ? 'bg-red-50/90 border-red-300 text-red-950 hover:bg-red-100/70 hover:border-red-400'
      : 'bg-emerald-50/80 border-emerald-300 text-emerald-950 hover:bg-emerald-100/70 hover:border-emerald-400';

  const statusLabel = isTransfer
    ? 'Transfer Point'
    : isOccupied
      ? 'Occupied'
      : 'Free';

  const statusIcon = isTransfer ? (
    <ArrowLeftRight className="w-4 h-4 text-blue-300 shrink-0" aria-hidden="true" />
  ) : isOccupied ? (
    <Package className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
  ) : (
    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
  );

  const ariaLabel = isTransfer
    ? `Location ${location.code}, Transfer Point`
    : isOccupied && location.pallet
      ? `Location ${location.code}, Occupied by pallet ${location.pallet.palletNumber}`
      : `Location ${location.code}, Free`;

  return (
    <button
      type="button"
      onClick={() => onSelect(location)}
      aria-pressed={isSelected}
      aria-label={ariaLabel}
      className={`w-full min-h-[92px] p-3 rounded-md border text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${containerStyle} ${
        isSelected ? 'ring-2 ring-blue-600 ring-offset-2' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2 w-full">
        <span className="font-mono text-sm font-semibold tracking-tight tabular-nums">
          {location.code}
        </span>
        {statusIcon}
      </div>

      <div className="min-w-0">
        <div
          className={`text-xs font-medium leading-tight ${
            isTransfer ? 'text-slate-200' : isOccupied ? 'text-red-800' : 'text-emerald-800'
          }`}
        >
          {statusLabel}
        </div>
        {isOccupied && location.pallet ? (
          <div className="mt-0.5 font-mono text-[11px] text-red-700/90 truncate tabular-nums">
            {location.pallet.palletNumber}
          </div>
        ) : isTransfer ? (
          <div className="mt-0.5 text-[11px] text-slate-400 truncate">
            Shuttle I/O
          </div>
        ) : (
          <div className="mt-0.5 text-[11px] text-emerald-700/80 truncate">
            Available
          </div>
        )}
      </div>
    </button>
  );
}
