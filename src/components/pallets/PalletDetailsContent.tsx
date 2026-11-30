import { Clock, Layers, MapPin, Package, ScanBarcode, Tag } from 'lucide-react';
import { PALLET_STATUS_META } from '../../styles/theme';
import type { Pallet } from '../../types/wms';
import { StatusText } from '../ui/StatusText';

interface PalletDetailsContentProps {
  pallet: Pallet;
  showLocationOccupiedBadge?: boolean;
}

export function PalletDetailsContent({
  pallet,
  showLocationOccupiedBadge = false,
}: PalletDetailsContentProps) {
  const palletStatusMeta = PALLET_STATUS_META[pallet.status];

  return (
    <dl className="divide-y divide-slate-200 text-sm">
      {showLocationOccupiedBadge ? (
        <div className="py-2.5 flex items-center justify-between gap-4">
          <dt className="text-slate-500">Location Status</dt>
          <dd>
            <StatusText label="Occupied" tone="danger" />
          </dd>
        </div>
      ) : null}

      <div className="py-2.5 flex items-center justify-between gap-4">
        <dt className="text-slate-500 inline-flex items-center gap-1.5">
          <Package className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>Pallet Number</span>
        </dt>
        <dd className="font-mono font-semibold text-slate-900">{pallet.palletNumber}</dd>
      </div>

      <div className="py-2.5 flex items-center justify-between gap-4">
        <dt className="text-slate-500 inline-flex items-center gap-1.5">
          <ScanBarcode className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>Barcode</span>
        </dt>
        <dd className="font-mono text-xs text-slate-800 tabular-nums">{pallet.barcode}</dd>
      </div>

      <div className="py-2.5 flex flex-col gap-1">
        <dt className="text-slate-500 inline-flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>Product Name</span>
        </dt>
        <dd className="font-medium text-slate-900">{pallet.productName}</dd>
      </div>

      <div className="py-2.5 flex items-center justify-between gap-4">
        <dt className="text-slate-500 inline-flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>Quantity</span>
        </dt>
        <dd className="font-mono font-semibold text-slate-900 tabular-nums">
          {pallet.quantity} units
        </dd>
      </div>

      <div className="py-2.5 flex items-center justify-between gap-4">
        <dt className="text-slate-500 inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>Storage Location</span>
        </dt>
        <dd className="font-mono font-semibold text-slate-900">{pallet.storageLocation}</dd>
      </div>

      <div className="py-2.5 flex items-center justify-between gap-4">
        <dt className="text-slate-500">Pallet Status</dt>
        <dd>
          <StatusText label={palletStatusMeta.label} tone={palletStatusMeta.tone} />
        </dd>
      </div>

      <div className="py-2.5 flex items-center justify-between gap-4">
        <dt className="text-slate-500 inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span>Last Updated</span>
        </dt>
        <dd className="text-xs text-slate-600 tabular-nums">{pallet.updatedAt}</dd>
      </div>
    </dl>
  );
}
