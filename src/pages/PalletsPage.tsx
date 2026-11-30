import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Eye, Loader2, MapPin, RefreshCw, Search, X } from 'lucide-react';
import { palletService } from '../api';
import { PalletDetailModal } from '../components/pallets/PalletDetailModal';
import { DataTable, type TableColumn } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { SectionCard } from '../components/ui/SectionCard';
import { StatusText } from '../components/ui/StatusText';
import { useWarehouse } from '../context/WarehouseContext';
import { STORAGE_LOCATION_CODES } from '../data/warehouseMapData';
import { usePermissions } from '../hooks/usePermissions';
import { PALLET_STATUS_META } from '../styles/theme';
import type { Pallet, PalletStatus } from '../types/wms';

type PalletStatusFilter = 'all' | PalletStatus;

export function PalletsPage() {
  const { can } = usePermissions();
  const isReadOnly = !can('load_pallet') && !can('unload_pallet');
  const {
    pallets: activeWarehousePallets,
    gridLocations,
    warehouseError,
  } = useWarehouse();

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<PalletStatusFilter>('all');

  const [pallets, setPallets] = useState<Pallet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [inspectedPallet, setInspectedPallet] = useState<Pallet | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Debounce free-text search to avoid excessive API requests while typing
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const fetchPallets = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setErrorMessage(null);

      const result = await palletService.listPallets(
        {
          search: debouncedSearch || undefined,
          storageLocation: selectedLocation,
          status: selectedStatus,
        },
        signal
      );

      if (signal?.aborted) {
        return;
      }

      if (result.ok) {
        setPallets(result.data);
        setErrorMessage(null);
      } else if (result.error.code !== 'REQUEST_ABORTED') {
        setErrorMessage(result.error.message);
      }

      setIsLoading(false);
    },
    [debouncedSearch, selectedLocation, selectedStatus]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchPallets(controller.signal);
    return () => controller.abort();
  }, [fetchPallets, reloadNonce, activeWarehousePallets.length]);

  const handleInspectPallet = async (row: Pallet) => {
    setInspectedPallet(row);
    const detailResult = await palletService.getPalletById(row.id);
    if (detailResult.ok) {
      setInspectedPallet(detailResult.data);
    }
  };

  const columns: TableColumn<Pallet>[] = useMemo(
    () => [
      {
        key: 'palletNumber',
        header: 'Pallet Number',
        render: (row) => (
          <span className="font-mono text-xs font-semibold text-slate-900">
            {row.palletNumber}
          </span>
        ),
      },
      {
        key: 'barcode',
        header: 'Barcode',
        render: (row) => (
          <span className="font-mono text-xs text-slate-600 tabular-nums">
            {row.barcode}
          </span>
        ),
      },
      {
        key: 'productName',
        header: 'Product Name',
        render: (row) => (
          <span className="text-sm text-slate-800">{row.productName}</span>
        ),
      },
      {
        key: 'quantity',
        header: 'Quantity',
        align: 'right',
        render: (row) => (
          <span className="font-mono text-xs text-slate-900 tabular-nums">
            {row.quantity}
          </span>
        ),
      },
      {
        key: 'storageLocation',
        header: 'Location',
        render: (row) => (
          <span className="font-mono text-xs font-medium text-slate-800">
            {row.storageLocation}
          </span>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        render: (row) => {
          const meta = PALLET_STATUS_META[row.status];
          return <StatusText label={meta.label} tone={meta.tone} />;
        },
      },
      {
        key: 'action',
        header: 'Action',
        align: 'right',
        render: (row) => (
          <button
            type="button"
            onClick={() => void handleInspectPallet(row)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 hover:text-slate-900 rounded transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View</span>
          </button>
        ),
      },
    ],
    []
  );

  const countSource =
    gridLocations.length > 0 && !warehouseError ? activeWarehousePallets : pallets;

  const statusTabs: { value: PalletStatusFilter; label: string; count: number }[] = useMemo(
    () => [
      { value: 'all', label: 'All', count: countSource.length },
      {
        value: 'stored',
        label: 'Stored',
        count: countSource.filter((p) => p.status === 'stored').length,
      },
      {
        value: 'staged',
        label: 'Staged',
        count: countSource.filter((p) => p.status === 'staged').length,
      },
      {
        value: 'hold',
        label: 'Hold',
        count: countSource.filter((p) => p.status === 'hold').length,
      },
    ],
    [countSource]
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setSelectedLocation('all');
    setSelectedStatus('all');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pallets"
        description={
          isReadOnly
            ? 'Read-only active pallet inventory inspection across all 24 warehouse storage locations.'
            : 'Search active pallets, barcodes, quantities, and assigned warehouse storage locations.'
        }
      />

      {errorMessage ? (
        <div
          role="alert"
          className="px-4 py-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="px-3 py-1.5 text-xs font-medium text-red-800 bg-white border border-red-200 hover:bg-red-100 rounded transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pallet number, barcode, or product..."
              aria-label="Search pallets by pallet number, barcode, or product name"
              className="w-full h-10 pl-9 pr-8 text-sm bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          <div className="relative sm:w-52">
            <MapPin
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              aria-label="Filter pallets by storage location"
              className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
            >
              <option value="all">All Locations (A2–E5)</option>
              {STORAGE_LOCATION_CODES.map((code) => (
                <option key={code} value={code}>
                  Location {code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Filter pallets by status"
          className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md overflow-x-auto"
        >
          {statusTabs.map((tab) => {
            const isSelected = tab.value === selectedStatus;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedStatus(tab.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="ml-1.5 text-slate-400 tabular-nums font-mono">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <SectionCard
        title="Active Pallet Inventory"
        subtitle={`Showing ${pallets.length} active pallet${pallets.length === 1 ? '' : 's'} in storage`}
        headerAction={
          isLoading ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" aria-hidden="true" />
              <span>Searching...</span>
            </span>
          ) : undefined
        }
        noPadding
      >
        {isLoading && pallets.length === 0 ? (
          <div className="py-12 px-5 text-center space-y-2">
            <Loader2 className="w-6 h-6 mx-auto text-blue-600 animate-spin" aria-hidden="true" />
            <p className="text-xs font-medium text-slate-600">Loading active pallets...</p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={pallets}
            rowKey={(row) => row.id}
            emptyTitle="No pallets match your search"
            emptyDescription="No active pallet records matched your pallet number, barcode, product name, or storage location filter."
            onResetFilters={
              debouncedSearch || selectedLocation !== 'all' || selectedStatus !== 'all'
                ? handleResetFilters
                : undefined
            }
          />
        )}
      </SectionCard>

      <PalletDetailModal
        pallet={inspectedPallet}
        onClose={() => setInspectedPallet(null)}
        isReadOnly={isReadOnly}
      />
    </div>
  );
}
