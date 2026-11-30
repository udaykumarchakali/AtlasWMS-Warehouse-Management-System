import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BatteryCharging,
  Cpu,
  LayoutGrid,
  List,
  Loader2,
  RefreshCw,
  Wrench,
  Zap,
} from 'lucide-react';
import { shuttleService } from '../api';
import { BatteryProgressBar } from '../components/shuttles/BatteryProgressBar';
import { ShuttleCard } from '../components/shuttles/ShuttleCard';
import { DataTable, type TableColumn } from '../components/ui/DataTable';
import { FilterBar, type FilterOption } from '../components/ui/FilterBar';
import { PageHeader } from '../components/ui/PageHeader';
import { SectionCard } from '../components/ui/SectionCard';
import { StatCard } from '../components/ui/StatCard';
import { StatusText } from '../components/ui/StatusText';
import { SHUTTLE_STATE_META } from '../styles/theme';
import type { ShuttleOperationalState, ShuttleUnit } from '../types/wms';

type ShuttleFilter = 'all' | ShuttleOperationalState;
type ShuttleViewMode = 'cards' | 'table';

const SHUTTLE_COLUMNS: TableColumn<ShuttleUnit>[] = [
  {
    key: 'id',
    header: 'Shuttle ID',
    render: (row) => (
      <span className="font-mono text-xs font-semibold text-slate-900">
        {row.id}
      </span>
    ),
  },
  {
    key: 'name',
    header: 'Unit Name',
    render: (row) => (
      <span className="text-sm font-medium text-slate-800">{row.name}</span>
    ),
  },
  {
    key: 'state',
    header: 'Shuttle Status',
    render: (row) => {
      const meta = SHUTTLE_STATE_META[row.state];
      return <StatusText label={meta.label} tone={meta.tone} />;
    },
  },
  {
    key: 'battery',
    header: 'Battery Level',
    align: 'right',
    render: (row) => (
      <BatteryProgressBar
        percent={row.batteryPercent}
        compact
        label={`${row.id} battery level`}
      />
    ),
  },
  {
    key: 'aisle',
    header: 'Assigned Aisle',
    render: (row) => (
      <span className="text-sm text-slate-700">{row.aisleAssignment}</span>
    ),
  },
  {
    key: 'location',
    header: 'Current Position',
    render: (row) => (
      <span className="font-mono text-xs text-slate-700">
        {row.currentLocation}
      </span>
    ),
  },
  {
    key: 'cyclesToday',
    header: 'Cycles',
    align: 'right',
    render: (row) => (
      <span className="font-mono text-xs text-slate-700 tabular-nums">
        {row.cyclesToday}
      </span>
    ),
  },
];

export function ShuttleStatusPage() {
  const [shuttles, setShuttles] = useState<ShuttleUnit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState<ShuttleFilter>('all');
  const [viewMode, setViewMode] = useState<ShuttleViewMode>('cards');

  const fetchShuttles = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMessage(null);

    const result = await shuttleService.listShuttles(signal);
    if (signal?.aborted) {
      return;
    }

    if (result.ok) {
      setShuttles(result.data);
      setErrorMessage(null);
    } else if (result.error.code !== 'REQUEST_ABORTED') {
      setErrorMessage(result.error.message);
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchShuttles(controller.signal);
    return () => controller.abort();
  }, [fetchShuttles, reloadNonce]);

  const fleetSummary = useMemo(() => {
    const total = shuttles.length;
    const active = shuttles.filter((s) => s.state === 'active').length;
    const charging = shuttles.filter((s) => s.state === 'charging').length;
    const maintenance = shuttles.filter((s) => s.state === 'maintenance').length;
    const avgBattery =
      total > 0
        ? Math.round(
            shuttles.reduce((sum, s) => sum + s.batteryPercent, 0) / total
          )
        : 0;

    return { total, active, charging, maintenance, avgBattery };
  }, [shuttles]);

  const filterOptions: FilterOption<ShuttleFilter>[] = useMemo(
    () => [
      { value: 'all', label: 'All', count: shuttles.length },
      {
        value: 'active',
        label: 'Active',
        count: shuttles.filter((s) => s.state === 'active').length,
      },
      {
        value: 'idle',
        label: 'Idle',
        count: shuttles.filter((s) => s.state === 'idle').length,
      },
      {
        value: 'charging',
        label: 'Charging',
        count: shuttles.filter((s) => s.state === 'charging').length,
      },
      {
        value: 'maintenance',
        label: 'Maintenance',
        count: shuttles.filter((s) => s.state === 'maintenance').length,
      },
    ],
    [shuttles]
  );

  const filteredShuttles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return shuttles.filter((shuttle) => {
      const matchesState =
        selectedState === 'all' || shuttle.state === selectedState;
      const matchesQuery =
        query.length === 0 ||
        shuttle.id.toLowerCase().includes(query) ||
        shuttle.name.toLowerCase().includes(query) ||
        shuttle.aisleAssignment.toLowerCase().includes(query) ||
        shuttle.currentLocation.toLowerCase().includes(query);
      return matchesState && matchesQuery;
    });
  }, [shuttles, searchQuery, selectedState]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedState('all');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shuttle Status"
        description="Read-only monitoring of automated warehouse shuttles, operational states, and battery charge levels."
        actions={
          <div
            role="group"
            aria-label="Shuttle view layout"
            className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md"
          >
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-pressed={viewMode === 'cards'}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Table</span>
            </button>
          </div>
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
          label="Total Shuttles"
          value={fleetSummary.total}
          detail="Assigned across facility aisles"
          icon={<Cpu className="w-4 h-4" aria-hidden="true" />}
        />
        <StatCard
          label="Active Shuttles"
          value={fleetSummary.active}
          detail="Currently executing tasks"
          icon={<Zap className="w-4 h-4 text-emerald-600" aria-hidden="true" />}
        />
        <StatCard
          label="Charging / Maintenance"
          value={`${fleetSummary.charging} / ${fleetSummary.maintenance}`}
          detail={`${fleetSummary.charging} charging · ${fleetSummary.maintenance} in service bay`}
          icon={<Wrench className="w-4 h-4 text-amber-600" aria-hidden="true" />}
        />
        <StatCard
          label="Average Battery Level"
          value={`${fleetSummary.avgBattery}%`}
          detail="Across all shuttle units"
          icon={<BatteryCharging className="w-4 h-4 text-blue-600" aria-hidden="true" />}
        />
      </div>

      <FilterBar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search shuttle ID, name, or aisle..."
        options={filterOptions}
        selectedOption={selectedState}
        onSelectOption={setSelectedState}
      />

      {isLoading ? (
        <div className="bg-white border border-slate-200 rounded-lg py-14 px-5 text-center space-y-2">
          <Loader2 className="w-6 h-6 mx-auto text-blue-600 animate-spin" aria-hidden="true" />
          <p className="text-xs font-medium text-slate-600">Loading shuttle telemetry...</p>
        </div>
      ) : shuttles.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg py-12 px-5 text-center">
          <p className="text-sm font-medium text-slate-900">No shuttles recorded</p>
          <p className="mt-1 text-xs text-slate-500">
            No shuttle records are currently available in the warehouse database.
          </p>
        </div>
      ) : viewMode === 'cards' ? (
        filteredShuttles.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg py-12 px-5 text-center">
            <p className="text-sm font-medium text-slate-900">
              No shuttles match your search
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your search query or status filter to view shuttle units.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredShuttles.map((shuttle) => (
              <ShuttleCard key={shuttle.id} shuttle={shuttle} />
            ))}
          </div>
        )
      ) : (
        <SectionCard
          title="AS/RS Shuttle Fleet"
          subtitle={`Showing ${filteredShuttles.length} of ${shuttles.length} shuttle units`}
          noPadding
        >
          <DataTable
            columns={SHUTTLE_COLUMNS}
            data={filteredShuttles}
            rowKey={(row) => row.id}
            emptyTitle="No shuttles match your search"
            emptyDescription="Adjust your search query or status filter to view shuttle units."
            onResetFilters={handleResetFilters}
          />
        </SectionCard>
      )}
    </div>
  );
}
