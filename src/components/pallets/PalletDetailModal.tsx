import { useEffect } from 'react';
import { Package, X } from 'lucide-react';
import { PALLET_STATUS_META } from '../../styles/theme';
import type { Pallet } from '../../types/wms';
import { StatusText } from '../ui/StatusText';
import { PalletDetailsContent } from './PalletDetailsContent';

interface PalletDetailModalProps {
  pallet: Pallet | null;
  onClose: () => void;
  isReadOnly?: boolean;
}

export function PalletDetailModal({
  pallet,
  onClose,
  isReadOnly = false,
}: PalletDetailModalProps) {
  useEffect(() => {
    if (!pallet) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pallet, onClose]);

  if (!pallet) {
    return null;
  }

  const statusMeta = PALLET_STATUS_META[pallet.status];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pallet-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-md bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2
                  id="pallet-modal-title"
                  className="font-mono text-base font-semibold text-slate-900"
                >
                  Location {pallet.storageLocation}
                </h2>
                <StatusText label={statusMeta.label} tone={statusMeta.tone} />
              </div>
              <p className="mt-0.5 text-xs text-slate-500 font-mono truncate">
                {pallet.palletNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close pallet details"
            className="p-2 -mr-1 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-4">
          <PalletDetailsContent pallet={pallet} showLocationOccupiedBadge />
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {isReadOnly ? 'Read-only inspection mode' : 'Storage bay occupied'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
