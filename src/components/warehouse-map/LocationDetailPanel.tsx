import { useEffect } from 'react';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  CheckCircle2,
  MapPin,
  Package,
  X,
} from 'lucide-react';
import { usePermissions } from '../../hooks/usePermissions';
import type { WarehouseGridLocation } from '../../types/wms';
import { PalletDetailsContent } from '../pallets/PalletDetailsContent';
import { SectionCard } from '../ui/SectionCard';
import { StatusText } from '../ui/StatusText';

interface LocationDetailPanelProps {
  location: WarehouseGridLocation | null;
  onClose: () => void;
  onRequestLoad?: (locationCode: string) => void;
  onRequestUnload?: (location: WarehouseGridLocation) => void;
}

function LocationDetailsBody({
  location,
  onClose,
  onRequestLoad,
  onRequestUnload,
}: {
  location: WarehouseGridLocation;
  onClose: () => void;
  onRequestLoad?: (locationCode: string) => void;
  onRequestUnload?: (location: WarehouseGridLocation) => void;
}) {
  const { can } = usePermissions();
  const canLoad = can('load_pallet');
  const canUnload = can('unload_pallet');

  const isTransfer = location.status === 'transfer';
  const isOccupied = location.status === 'occupied';
  const isFree = location.status === 'free';

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-md border flex items-center justify-center shrink-0 ${
              isTransfer
                ? 'bg-slate-900 border-slate-900 text-white'
                : isOccupied
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            {isTransfer ? (
              <ArrowLeftRight className="w-5 h-5" aria-hidden="true" />
            ) : isOccupied ? (
              <Package className="w-5 h-5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="font-mono text-lg font-semibold text-slate-900 leading-tight">
              {isTransfer ? 'Transfer Point (A1)' : `Location ${location.code}`}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 font-mono">
              Column {location.column} · Row {location.row}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close location details"
          className="p-2 -mr-1 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="border-t border-slate-200 pt-4">
        {isTransfer ? (
          <div className="space-y-4">
            <dl className="divide-y divide-slate-200 text-sm">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Location Name</dt>
                <dd className="font-semibold text-slate-900">Transfer Point</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Location ID</dt>
                <dd className="font-mono font-semibold text-slate-900">{location.code}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Designation</dt>
                <dd>
                  <StatusText label="Entry / Exit Point" tone="info" />
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Storage Eligibility</dt>
                <dd className="text-slate-700">Not a storage location</dd>
              </div>
            </dl>
            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3">
              A1 is the dedicated pallet entry and exit point for shuttle handoffs. It is excluded from the 24 storage locations and cannot be loaded or unloaded as a storage bay.
            </p>
          </div>
        ) : isOccupied && location.pallet ? (
          <div className="space-y-4">
            <PalletDetailsContent pallet={location.pallet} showLocationOccupiedBadge />
            <p className="text-xs text-slate-600 leading-relaxed bg-red-50/60 border border-red-200 rounded-md p-3">
              Location {location.code} is currently occupied by pallet{' '}
              <span className="font-mono font-medium text-slate-900">
                {location.pallet.palletNumber}
              </span>
              .
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <dl className="divide-y divide-slate-200 text-sm">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Location ID</dt>
                <dd className="font-mono font-semibold text-slate-900">{location.code}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Location Status</dt>
                <dd>
                  <StatusText label="Free" tone="nominal" />
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Assigned Pallet</dt>
                <dd className="text-slate-500">None</dd>
              </div>
            </dl>
            <p className="text-xs text-emerald-900 leading-relaxed bg-emerald-50/70 border border-emerald-200 rounded-md p-3">
              Location {location.code} is free and available for pallet storage.
            </p>
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isFree && canLoad ? (
            <button
              type="button"
              onClick={() => onRequestLoad?.(location.code)}
              className="px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Load Pallet</span>
            </button>
          ) : null}

          {isOccupied && canUnload && location.pallet ? (
            <button
              type="button"
              onClick={() => onRequestUnload?.(location)}
              className="px-3.5 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowUpFromLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unload Pallet</span>
            </button>
          ) : null}

          {!canLoad && !canUnload ? (
            <span className="text-xs text-slate-500">Read-only inspection</span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap ml-auto"
        >
          Close Details
        </button>
      </div>
    </div>
  );
}

export function LocationDetailPanel({
  location,
  onClose,
  onRequestLoad,
  onRequestUnload,
}: LocationDetailPanelProps) {
  useEffect(() => {
    if (!location) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [location, onClose]);

  return (
    <>
      <div className="hidden lg:block">
        <SectionCard
          title="Location Details"
          subtitle={
            location
              ? `Inspecting grid coordinate ${location.code}`
              : 'Click any cell on the 5x5 grid'
          }
        >
          {location ? (
            <LocationDetailsBody
              location={location}
              onClose={onClose}
              onRequestLoad={onRequestLoad}
              onRequestUnload={onRequestUnload}
            />
          ) : (
            <div className="py-10 text-center space-y-2">
              <div className="w-10 h-10 mx-auto rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
                <MapPin className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-slate-900">No Location Selected</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Select any storage location (A2–E5) or the A1 transfer point on the grid to inspect its status and pallet record.
              </p>
            </div>
          )}
        </SectionCard>
      </div>

      {location ? (
        <div
          className="fixed inset-0 z-40 lg:hidden flex items-center justify-center p-4 bg-slate-950/50"
          role="dialog"
          aria-modal="true"
          aria-label={`Location ${location.code} details`}
          onClick={onClose}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-5 shadow-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <LocationDetailsBody
              location={location}
              onClose={onClose}
              onRequestLoad={onRequestLoad}
              onRequestUnload={onRequestUnload}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
