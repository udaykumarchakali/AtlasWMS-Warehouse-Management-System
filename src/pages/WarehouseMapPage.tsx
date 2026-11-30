import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  CheckCircle2,
  Grid3X3,
  Loader2,
  Package,
  Percent,
  RefreshCw,
  X,
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { SectionCard } from '../components/ui/SectionCard';
import { StatCard } from '../components/ui/StatCard';
import { LoadPalletModal } from '../components/warehouse-map/LoadPalletModal';
import { LocationDetailPanel } from '../components/warehouse-map/LocationDetailPanel';
import { UnloadPalletModal } from '../components/warehouse-map/UnloadPalletModal';
import { WarehouseGrid } from '../components/warehouse-map/WarehouseGrid';
import { WarehouseLegend } from '../components/warehouse-map/WarehouseLegend';
import { useWarehouse } from '../context/WarehouseContext';
import { usePermissions } from '../hooks/usePermissions';
import type { Pallet, WarehouseGridLocation } from '../types/wms';

export function WarehouseMapPage() {
  const { can } = usePermissions();
  const canLoad = can('load_pallet');
  const canUnload = can('unload_pallet');

  const {
    gridLocations,
    occupancyStats,
    isLoadingWarehouse,
    warehouseError,
    refreshWarehouseData,
  } = useWarehouse();

  const [selectedLocationCode, setSelectedLocationCode] = useState<string | null>(null);
  const [isLoadModalOpen, setIsLoadModalOpen] = useState(false);
  const [loadModalInitialLocation, setLoadModalInitialLocation] = useState<string | null>(null);
  const [unloadTargetLocation, setUnloadTargetLocation] = useState<WarehouseGridLocation | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const selectedLocation: WarehouseGridLocation | null = useMemo(() => {
    if (!selectedLocationCode) return null;
    return gridLocations.find((loc) => loc.code === selectedLocationCode) ?? null;
  }, [gridLocations, selectedLocationCode]);

  const handleSelectLocation = (location: WarehouseGridLocation) => {
    setSelectedLocationCode(location.code);
  };

  const handleCloseDetails = () => {
    setSelectedLocationCode(null);
  };

  const handleOpenLoadModal = (preferredLocation?: string) => {
    if (!canLoad) return;
    const candidate =
      preferredLocation ??
      (selectedLocation?.status === 'free' ? selectedLocation.code : null);
    setLoadModalInitialLocation(candidate);
    setIsLoadModalOpen(true);
  };

  const handleRequestUnload = (location: WarehouseGridLocation) => {
    if (!canUnload || location.status !== 'occupied' || !location.pallet) return;
    setUnloadTargetLocation(location);
  };

  const handlePalletLoaded = (pallet: Pallet) => {
    setIsLoadModalOpen(false);
    setLoadModalInitialLocation(null);
    setSelectedLocationCode(pallet.storageLocation);
    setSuccessMessage(
      `Pallet ${pallet.palletNumber} (${pallet.productName}) was successfully loaded into location ${pallet.storageLocation}.`
    );
  };

  const handlePalletUnloaded = (pallet: Pallet, locationCode: string) => {
    setUnloadTargetLocation(null);
    setSelectedLocationCode(locationCode);
    setSuccessMessage(
      `Pallet ${pallet.palletNumber} was unloaded via transfer point A1 and removed from active stock. Location ${locationCode} is now free.`
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Warehouse Map"
        description={
          canLoad || canUnload
            ? '5x5 automated storage grid featuring 24 pallet rack locations (A2-E5) and the A1 shuttle transfer point.'
            : 'Read-only 5x5 automated storage grid featuring 24 pallet rack locations (A2-E5) and the A1 shuttle transfer point.'
        }
        actions={
          canLoad ? (
            <button
              type="button"
              onClick={() => handleOpenLoadModal()}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Load Pallet</span>
            </button>
          ) : undefined
        }
      />

      {successMessage ? (
        <div
          role="status"
          className="px-4 py-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            aria-label="Dismiss success notification"
            className="p-1 text-emerald-700 hover:text-emerald-950 rounded cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      {warehouseError ? (
        <div
          role="alert"
          className="px-4 py-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
            <span>{warehouseError}</span>
          </div>
          <button
            type="button"
            onClick={() => void refreshWarehouseData()}
            className="px-3 py-1.5 text-xs font-medium text-red-800 bg-white border border-red-200 hover:bg-red-100 rounded transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Storage Locations"
          value={occupancyStats.totalStorageLocations}
          detail="Excludes A1 transfer point"
          icon={<Grid3X3 className="w-4 h-4" aria-hidden="true" />}
        />
        <StatCard
          label="Occupied Locations"
          value={occupancyStats.occupiedLocations}
          detail="Currently holding pallets"
          icon={<Package className="w-4 h-4 text-red-600" aria-hidden="true" />}
        />
        <StatCard
          label="Free Locations"
          value={occupancyStats.freeLocations}
          detail="Available for storage"
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />}
        />
        <StatCard
          label="Occupancy Percentage"
          value={`${occupancyStats.occupancyPercentage}%`}
          detail={`${occupancyStats.occupiedLocations} of ${occupancyStats.totalStorageLocations} bays occupied`}
          icon={<Percent className="w-4 h-4" aria-hidden="true" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <SectionCard
            title="Storage Bay Layout (5x5)"
            subtitle="Select any coordinate from A1 to E5 to inspect its current status or pallet contents"
          >
            {isLoadingWarehouse && gridLocations.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <Loader2
                  className="w-6 h-6 mx-auto text-blue-600 animate-spin"
                  aria-hidden="true"
                />
                <p className="text-xs font-medium text-slate-600">
                  Loading warehouse map locations...
                </p>
              </div>
            ) : gridLocations.length === 0 ? (
              <div className="py-14 text-center space-y-2">
                <p className="text-sm font-medium text-slate-900">
                  Warehouse locations unavailable
                </p>
                <p className="text-xs text-slate-500">
                  Unable to load the 5x5 storage grid from the backend.
                </p>
                <button
                  type="button"
                  onClick={() => void refreshWarehouseData()}
                  className="mt-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Reload Map
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="pb-4 border-b border-slate-200">
                  <WarehouseLegend
                    freeCount={occupancyStats.freeLocations}
                    occupiedCount={occupancyStats.occupiedLocations}
                  />
                </div>

                <WarehouseGrid
                  locations={gridLocations}
                  selectedLocationCode={selectedLocationCode}
                  onSelectLocation={handleSelectLocation}
                />
              </div>
            )}
          </SectionCard>
        </div>

        <div className="lg:col-span-4">
          <LocationDetailPanel
            location={selectedLocation}
            onClose={handleCloseDetails}
            onRequestLoad={(code) => handleOpenLoadModal(code)}
            onRequestUnload={handleRequestUnload}
          />
        </div>
      </div>

      {canLoad ? (
        <LoadPalletModal
          isOpen={isLoadModalOpen}
          initialLocationCode={loadModalInitialLocation}
          onClose={() => setIsLoadModalOpen(false)}
          onLoaded={handlePalletLoaded}
        />
      ) : null}

      {canUnload ? (
        <UnloadPalletModal
          isOpen={unloadTargetLocation !== null}
          location={unloadTargetLocation}
          onClose={() => setUnloadTargetLocation(null)}
          onUnloaded={handlePalletUnloaded}
        />
      ) : null}
    </div>
  );
}
