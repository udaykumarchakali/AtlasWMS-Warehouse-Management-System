import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Grid3X3,
  Loader2,
  Package,
  Percent,
  RefreshCw,
} from 'lucide-react';
import { dashboardService, shuttleService } from '../api';
import { OccupancyHistoryChart } from '../components/dashboard/OccupancyHistoryChart';
import { DataTable, type TableColumn } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { SectionCard } from '../components/ui/SectionCard';
import { StatCard } from '../components/ui/StatCard';
import { StatusText } from '../components/ui/StatusText';
import { useWarehouse } from '../context/WarehouseContext';
import { PALLET_STATUS_META, SHUTTLE_STATE_META } from '../styles/theme';
import type { DashboardStatistics } from '../types/api';
import type { NavRoute, Pallet, ShuttleUnit } from '../types/wms';

interface DashboardPageProps {
  onNavigate: (route: NavRoute) => void;
}

const AUDIT_PALLET_COLUMNS: TableColumn<Pallet>[] = [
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
    key: 'productName',
    header: 'Product Name',
    render: (row) => (
      <span className="text-sm text-slate-800">{row.productName}</span>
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
    key: 'status',
    header: 'Status',
    render: (row) => {
      const meta = PALLET_STATUS_META[row.status];
      return <StatusText label={meta.label} tone={meta.tone} />;
    },
  },
];

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { pallets, occupancyStats } = useWarehouse();

  const [dashboardStats, setDashboardStats] = useState<DashboardStatistics | null>(null);
  const [shuttles, setShuttles] = useState<ShuttleUnit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const fetchDashboard = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMessage(null);

    const [statsRes, shuttlesRes] = await Promise.all([
      dashboardService.getDashboardStatistics(signal),
      shuttleService.listShuttles(signal),
    ]);

    if (signal?.aborted) {
      return;
    }

    if (statsRes.ok) {
      setDashboardStats(statsRes.data);
    } else if (statsRes.error.code !== 'REQUEST_ABORTED') {
      setErrorMessage(statsRes.error.message);
    }

    if (shuttlesRes.ok) {
      setShuttles(shuttlesRes.data);
    } else if (shuttlesRes.error.code !== 'REQUEST_ABORTED' && statsRes.ok) {
      setErrorMessage(shuttlesRes.error.message);
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchDashboard(controller.signal);
    return () => controller.abort();
  }, [fetchDashboard, reloadNonce, pallets.length]);

  const activeStats = dashboardStats ?? {
    ...occupancyStats,
    activePalletCount: pallets.length,
    activeShuttleCount: shuttles.filter((s) => s.state === 'active').length,
    totalShuttleCount: shuttles.length,
    occupancyHistory: [],
  };

  const recentPallets = useMemo(() => pallets.slice(0, 6), [pallets]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auditor Dashboard"
        description="Warehouse storage capacity overview, dynamic occupancy metrics, and 7-day utilization history."
        actions={
          <button
            type="button"
            onClick={() => onNavigate('warehouse-map')}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Warehouse Map</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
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

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Storage Locations"
          value={activeStats.totalStorageLocations}
          detail="5x5 grid bays A2–E5 (excludes A1)"
          icon={<Grid3X3 className="w-4 h-4" aria-hidden="true" />}
        />
        <StatCard
          label="Occupied Locations"
          value={activeStats.occupiedLocations}
          detail={`${activeStats.activePalletCount} active pallets stored`}
          icon={<Package className="w-4 h-4 text-red-600" aria-hidden="true" />}
        />
        <StatCard
          label="Free Locations"
          value={activeStats.freeLocations}
          detail="Available for pallet loading"
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />}
        />
        <StatCard
          label="Occupancy Percentage"
          value={`${activeStats.occupancyPercentage}%`}
          detail={`${activeStats.occupiedLocations} of ${activeStats.totalStorageLocations} bays occupied`}
          icon={<Percent className="w-4 h-4" aria-hidden="true" />}
        />
      </div>

      <SectionCard
        title="7-Day Occupancy History"
        subtitle="Daily comparison of occupied vs. free storage locations over the last 7 days (Today reflects live warehouse state)"
      >
        {isLoading && activeStats.occupancyHistory.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Loader2 className="w-6 h-6 mx-auto text-blue-600 animate-spin" aria-hidden="true" />
            <p className="text-xs font-medium text-slate-600">
              Loading 7-day occupancy history...
            </p>
          </div>
        ) : activeStats.occupancyHistory.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No occupancy history available
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Unable to retrieve 7-day occupancy snapshots from the backend.
            </p>
          </div>
        ) : (
          <OccupancyHistoryChart
            data={activeStats.occupancyHistory}
            maxCapacity={activeStats.totalStorageLocations}
          />
        )}
      </SectionCard>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <SectionCard
            title="Active Stock Snapshot"
            subtitle={`Showing ${recentPallets.length} of ${pallets.length} pallets currently in storage`}
            headerAction={
              <button
                type="button"
                onClick={() => onNavigate('pallets')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
              >
                <span>Inspect All Pallets</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            }
            noPadding
          >
            <DataTable
              columns={AUDIT_PALLET_COLUMNS}
              data={recentPallets}
              rowKey={(row) => row.id}
              emptyTitle="No active pallets in storage"
              emptyDescription="All 24 storage bays are currently free."
            />
          </SectionCard>
        </div>

        <div className="lg:col-span-5">
          <SectionCard
            title="Shuttle Fleet Snapshot"
            subtitle="Read-only operational state across automated aisles"
            headerAction={
              <button
                type="button"
                onClick={() => onNavigate('shuttle-status')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
              >
                <span>Fleet Details</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            }
            noPadding
          >
            {isLoading && shuttles.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Loader2 className="w-5 h-5 mx-auto text-blue-600 animate-spin" aria-hidden="true" />
                <p className="text-xs text-slate-500">Loading shuttles...</p>
              </div>
            ) : shuttles.length === 0 ? (
              <div className="py-10 px-5 text-center">
                <p className="text-sm font-medium text-slate-900">No shuttles found</p>
                <p className="mt-1 text-xs text-slate-500">
                  No shuttle records are currently stored in the database.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {shuttles.map((shuttle) => {
                  const statusMeta = SHUTTLE_STATE_META[shuttle.state];
                  return (
                    <div
                      key={shuttle.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {shuttle.id}
                          </span>
                          <span className="text-sm text-slate-700 truncate">
                            {shuttle.aisleAssignment}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 font-mono truncate">
                          {shuttle.currentLocation}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          {shuttle.batteryPercent}%
                        </span>
                        <StatusText label={statusMeta.label} tone={statusMeta.tone} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
