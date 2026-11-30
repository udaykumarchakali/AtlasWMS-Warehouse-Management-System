import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  CheckCircle2,
  Loader2,
  X,
} from 'lucide-react';
import { useWarehouse } from '../../context/WarehouseContext';
import { TRANSFER_POINT_CODE } from '../../data/warehouseMapData';
import type { Pallet } from '../../types/wms';

interface LoadPalletModalProps {
  isOpen: boolean;
  initialLocationCode?: string | null;
  onClose: () => void;
  onLoaded: (pallet: Pallet) => void;
}

interface FormErrors {
  palletNumber?: string;
  barcode?: string;
  productName?: string;
  quantity?: string;
  storageLocation?: string;
}

export function LoadPalletModal({
  isOpen,
  initialLocationCode,
  onClose,
  onLoaded,
}: LoadPalletModalProps) {
  const { pallets, freeLocations, isLoadingOperation, loadPallet } = useWarehouse();

  const [palletNumber, setPalletNumber] = useState('');
  const [barcode, setBarcode] = useState('');
  const [productName, setProductName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [storageLocation, setStorageLocation] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const isInitialFree =
      initialLocationCode &&
      freeLocations.some((loc) => loc.code === initialLocationCode);

    setPalletNumber('');
    setBarcode('');
    setProductName('');
    setQuantity('');
    setStorageLocation(
      isInitialFree ? initialLocationCode : freeLocations[0]?.code ?? ''
    );
    setFieldErrors({});
    setSubmitError(null);
  }, [isOpen, initialLocationCode, freeLocations]);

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

  if (!isOpen) {
    return null;
  }

  const hasFreeLocations = freeLocations.length > 0;

  const validate = (): boolean => {
    const errors: FormErrors = {};
    const trimmedPallet = palletNumber.trim();
    const trimmedBarcode = barcode.trim();
    const trimmedProduct = productName.trim();
    const parsedQuantity = Number(quantity);

    if (!trimmedPallet) {
      errors.palletNumber = 'Pallet number is required.';
    } else if (
      pallets.some(
        (p) => p.palletNumber.toLowerCase() === trimmedPallet.toLowerCase()
      )
    ) {
      errors.palletNumber = `Pallet number ${trimmedPallet} already exists.`;
    }

    if (!trimmedBarcode) {
      errors.barcode = 'Barcode is required.';
    } else if (
      pallets.some((p) => p.barcode.toLowerCase() === trimmedBarcode.toLowerCase())
    ) {
      errors.barcode = `Barcode ${trimmedBarcode} already exists.`;
    }

    if (!trimmedProduct) {
      errors.productName = 'Product name is required.';
    }

    if (!quantity.trim()) {
      errors.quantity = 'Quantity is required.';
    } else if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
      errors.quantity = 'Quantity must be a positive whole number.';
    }

    if (!hasFreeLocations) {
      errors.storageLocation = 'No free storage locations are available.';
    } else if (!storageLocation) {
      errors.storageLocation = 'Destination storage location is required.';
    } else if (storageLocation === TRANSFER_POINT_CODE) {
      errors.storageLocation = 'A1 is the transfer point and cannot store pallets.';
    } else if (!freeLocations.some((loc) => loc.code === storageLocation)) {
      errors.storageLocation = `Location ${storageLocation} is not a free storage location.`;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    if (!validate()) {
      return;
    }

    const result = await loadPallet({
      palletNumber,
      barcode,
      productName,
      quantity: Number(quantity),
      storageLocation,
    });

    if (!result.ok) {
      if (result.fieldErrors) {
        const mappedErrors: FormErrors = {};
        if (result.fieldErrors.pallet_number?.[0]) {
          mappedErrors.palletNumber = result.fieldErrors.pallet_number[0];
        }
        if (result.fieldErrors.barcode?.[0]) {
          mappedErrors.barcode = result.fieldErrors.barcode[0];
        }
        if (result.fieldErrors.item_name?.[0]) {
          mappedErrors.productName = result.fieldErrors.item_name[0];
        }
        if (result.fieldErrors.quantity?.[0]) {
          mappedErrors.quantity = result.fieldErrors.quantity[0];
        }
        if (result.fieldErrors.storage_location?.[0]) {
          mappedErrors.storageLocation = result.fieldErrors.storage_location[0];
        }
        if (Object.keys(mappedErrors).length > 0) {
          setFieldErrors(mappedErrors);
        }
      }
      setSubmitError(result.error);
      return;
    }

    onLoaded(result.pallet);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="load-pallet-modal-title"
      onClick={() => {
        if (!isLoadingOperation) onClose();
      }}
    >
      <div
        className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
              <ArrowDownToLine className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="load-pallet-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Load Pallet to Storage
              </h2>
              <p className="text-xs text-slate-500">
                Assign a pallet via transfer point A1 into a free storage bay.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isLoadingOperation}
            onClick={onClose}
            aria-label="Close load pallet dialog"
            className="p-2 -mr-1 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto flex-1">
          <div className="p-6 space-y-4">
            {!hasFreeLocations ? (
              <div
                role="alert"
                className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  No free storage locations are currently available. All 24 storage locations (A2–E5) are occupied.
                </span>
              </div>
            ) : null}

            {submitError ? (
              <div
                role="alert"
                className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="load-pallet-number"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Pallet Number
                </label>
                <input
                  id="load-pallet-number"
                  type="text"
                  value={palletNumber}
                  disabled={isLoadingOperation || !hasFreeLocations}
                  onChange={(e) => {
                    setPalletNumber(e.target.value);
                    if (fieldErrors.palletNumber) {
                      setFieldErrors((prev) => ({ ...prev, palletNumber: undefined }));
                    }
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder="e.g. PLT-2026-014"
                  aria-invalid={Boolean(fieldErrors.palletNumber)}
                  className={`w-full h-10 px-3 text-sm font-mono bg-white border rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors disabled:bg-slate-50 ${
                    fieldErrors.palletNumber
                      ? 'border-red-400 focus:ring-red-600/20 focus:border-red-600'
                      : 'border-slate-200 focus:ring-blue-600/20 focus:border-blue-600'
                  }`}
                />
                {fieldErrors.palletNumber ? (
                  <p className="mt-1 text-xs text-red-700">{fieldErrors.palletNumber}</p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="load-barcode"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Barcode
                </label>
                <input
                  id="load-barcode"
                  type="text"
                  value={barcode}
                  disabled={isLoadingOperation || !hasFreeLocations}
                  onChange={(e) => {
                    setBarcode(e.target.value);
                    if (fieldErrors.barcode) {
                      setFieldErrors((prev) => ({ ...prev, barcode: undefined }));
                    }
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder="e.g. 8901425001144"
                  aria-invalid={Boolean(fieldErrors.barcode)}
                  className={`w-full h-10 px-3 text-sm font-mono bg-white border rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors disabled:bg-slate-50 ${
                    fieldErrors.barcode
                      ? 'border-red-400 focus:ring-red-600/20 focus:border-red-600'
                      : 'border-slate-200 focus:ring-blue-600/20 focus:border-blue-600'
                  }`}
                />
                {fieldErrors.barcode ? (
                  <p className="mt-1 text-xs text-red-700">{fieldErrors.barcode}</p>
                ) : null}
              </div>
            </div>

            <div>
              <label
                htmlFor="load-product-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Product Name
              </label>
              <input
                id="load-product-name"
                type="text"
                value={productName}
                disabled={isLoadingOperation || !hasFreeLocations}
                onChange={(e) => {
                  setProductName(e.target.value);
                  if (fieldErrors.productName) {
                    setFieldErrors((prev) => ({ ...prev, productName: undefined }));
                  }
                  if (submitError) setSubmitError(null);
                }}
                placeholder="e.g. High-Torque Stepper Motor Kits"
                aria-invalid={Boolean(fieldErrors.productName)}
                className={`w-full h-10 px-3 text-sm bg-white border rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors disabled:bg-slate-50 ${
                  fieldErrors.productName
                    ? 'border-red-400 focus:ring-red-600/20 focus:border-red-600'
                    : 'border-slate-200 focus:ring-blue-600/20 focus:border-blue-600'
                }`}
              />
              {fieldErrors.productName ? (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.productName}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="load-quantity"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Quantity (units)
                </label>
                <input
                  id="load-quantity"
                  type="number"
                  min={1}
                  step={1}
                  value={quantity}
                  disabled={isLoadingOperation || !hasFreeLocations}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    if (fieldErrors.quantity) {
                      setFieldErrors((prev) => ({ ...prev, quantity: undefined }));
                    }
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder="e.g. 24"
                  aria-invalid={Boolean(fieldErrors.quantity)}
                  className={`w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors disabled:bg-slate-50 ${
                    fieldErrors.quantity
                      ? 'border-red-400 focus:ring-red-600/20 focus:border-red-600'
                      : 'border-slate-200 focus:ring-blue-600/20 focus:border-blue-600'
                  }`}
                />
                {fieldErrors.quantity ? (
                  <p className="mt-1 text-xs text-red-700">{fieldErrors.quantity}</p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="load-destination"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Destination Storage Location
                </label>
                <select
                  id="load-destination"
                  value={storageLocation}
                  disabled={isLoadingOperation || !hasFreeLocations}
                  onChange={(e) => {
                    setStorageLocation(e.target.value);
                    if (fieldErrors.storageLocation) {
                      setFieldErrors((prev) => ({ ...prev, storageLocation: undefined }));
                    }
                    if (submitError) setSubmitError(null);
                  }}
                  aria-invalid={Boolean(fieldErrors.storageLocation)}
                  className={`w-full h-10 px-3 text-sm font-mono bg-white border rounded-md text-slate-900 focus:outline-none focus:ring-2 transition-colors disabled:bg-slate-50 ${
                    fieldErrors.storageLocation
                      ? 'border-red-400 focus:ring-red-600/20 focus:border-red-600'
                      : 'border-slate-200 focus:ring-blue-600/20 focus:border-blue-600'
                  }`}
                >
                  {hasFreeLocations ? (
                    freeLocations.map((loc) => (
                      <option key={loc.code} value={loc.code}>
                        {loc.code} (Free)
                      </option>
                    ))
                  ) : (
                    <option value="">No free locations</option>
                  )}
                </select>
                {fieldErrors.storageLocation ? (
                  <p className="mt-1 text-xs text-red-700">{fieldErrors.storageLocation}</p>
                ) : null}
              </div>
            </div>

            {storageLocation && hasFreeLocations ? (
              <div className="px-3 py-2.5 rounded-md bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>
                  Selected destination:{' '}
                  <span className="font-mono font-semibold">{storageLocation}</span> (Free storage bay · {freeLocations.length} available)
                </span>
              </div>
            ) : null}
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              disabled={isLoadingOperation}
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoadingOperation || !hasFreeLocations}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:cursor-not-allowed"
            >
              {isLoadingOperation ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Loading Pallet...</span>
                </>
              ) : (
                <>
                  <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Load Pallet</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
