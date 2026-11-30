export type NavRoute =
  | 'dashboard'
  | 'warehouse-map'
  | 'pallets'
  | 'shuttle-status'
  | 'users'
  | 'settings';

export type PalletStatus = 'stored' | 'staged' | 'hold';

export type ShuttleOperationalState = 'active' | 'idle' | 'charging' | 'maintenance';

export interface NavItem {
  id: NavRoute;
  label: string;
  description: string;
}

export interface Pallet {
  id: string;
  palletNumber: string;
  barcode: string;
  productName: string;
  quantity: number;
  storageLocation: string;
  status: PalletStatus;
  updatedAt: string;
}

export interface ShuttleUnit {
  id: string;
  name: string;
  aisleAssignment: string;
  currentLocation: string;
  state: ShuttleOperationalState;
  batteryPercent: number;
  carryingPalletId: string | null;
  cyclesToday: number;
  lastDiagnostic: string;
}

export interface FacilitySettings {
  facilityName: string;
  facilityCode: string;
  timezone: string;
  occupancyAlertThreshold: number;
  defaultBayMaxWeightKg: number;
  autoAssignChargingThreshold: number;
  weightUnit: 'kg' | 'lbs';
}

export type GridColumnLabel = 'A' | 'B' | 'C' | 'D' | 'E';

export type GridRowLabel = 1 | 2 | 3 | 4 | 5;

export type GridLocationKind = 'transfer' | 'storage';

export type GridLocationStatus = 'transfer' | 'free' | 'occupied';

export interface WarehouseGridLocation {
  code: string;
  column: GridColumnLabel;
  row: GridRowLabel;
  kind: GridLocationKind;
  status: GridLocationStatus;
  pallet: Pallet | null;
}

export interface WarehouseOccupancyStats {
  totalStorageLocations: number;
  occupiedLocations: number;
  freeLocations: number;
  occupancyPercentage: number;
}

export interface LoadPalletInput {
  palletNumber: string;
  barcode: string;
  productName: string;
  quantity: number;
  storageLocation: string;
}

export type LoadPalletResult =
  | { ok: true; pallet: Pallet }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export type UnloadPalletResult =
  | { ok: true; unloadedPallet: Pallet; locationCode: string }
  | { ok: false; error: string };
