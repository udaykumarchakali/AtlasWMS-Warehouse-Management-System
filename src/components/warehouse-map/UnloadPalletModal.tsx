import { useEffect, useState } from 'react';
import { AlertCircle, ArrowUpFromLine, Loader2, X } from 'lucide-react';
import { useWarehouse } from '../../context/WarehouseContext';
import type { Pallet, WarehouseGridLocation } from '../../types/wms';

interface UnloadPalletModalProps {
  isOpen: boolean;
  location: WarehouseGridLocation | null;
  onClose: () => void;
  onUnloaded: (pallet: Pallet, locationCode: string) => void;
}

export function UnloadPalletModal({
  isOpen,
  location,
  onClose,
  onUnloaded,
}: UnloadPalletModalProps) {
  const { isLoadingOperation, unloadPallet } = useWarehouse();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
  }, [isOpen, location?.code]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLoadingOperation) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoadingOperation, onClose]);

  if (!isOpen || !location || location.status !== 'occupied' || !location.pallet) {
    return null;
  }

  const pallet = location.pallet;

  const handleConfirmUnload = async () => {
    setErrorMessage(null);
    const result = await unloadPallet(location.code);

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    onUnloaded(result.unloadedPallet, result.locationCode);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unload-pallet-modal-title"
      onClick={() => {
        if (!isLoadingOperation) onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
              <ArrowUpFromLine className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="unload-pallet-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Confirm Unload Pallet
              </h2>
              <p className="text-xs text-slate-500 font-mono">
                Location {location.code} -&gt; Transfer Point A1
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isLoadingOperation}
            onClick={onClose}
            aria-label="Close unload confirmation"
            className="p-2 -mr-1 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {errorMessage ? (
            <div
              role="alert"
              className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <dl className="divide-y divide-slate-200 border border-slate-200 rounded-md px-4 text-sm">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Storage Location</dt>
              <dd className="font-mono font-semibold text-slate-900">{location.code}</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Pallet Number</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {pallet.palletNumber}
              </dd>
            </div>
            <div className="py-2.5 flex flex-col gap-1">
              <dt className="text-slate-500">Product Name</dt>
              <dd className="font-medium text-slate-900">{pallet.productName}</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Quantity</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                {pallet.quantity} units
              </dd>
            </div>
          </dl>

          <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3">
            Unloading returns this pallet through transient transfer point{' '}
            <span className="font-mono font-medium text-slate-900">A1</span> and removes it from active warehouse stock. Storage location{' '}
            <span className="font-mono font-medium text-slate-900">{location.code}</span>{' '}
            will become free and available for future loading.
          </p>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={isLoadingOperation}
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isLoadingOperation}
            onClick={handleConfirmUnload}
            className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:bg-red-400 rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:cursor-not-allowed"
          >
            {isLoadingOperation ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Unloading...</span>
              </>
            ) : (
              <>
                <ArrowUpFromLine className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Confirm Unload</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
