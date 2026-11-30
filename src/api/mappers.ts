import type {
  AuthUser,
  DashboardStatistics,
  ManagedUser,
  OccupancyHistoryPoint,
  Pallet,
  PalletStatus,
  ShuttleUnit,
  UserAccountStatus,
  UserRole,
} from '../types/api';
import type {
  GridColumnLabel,
  GridLocationKind,
  GridLocationStatus,
  GridRowLabel,
  ShuttleOperationalState,
  WarehouseGridLocation,
} from '../types/wms';

export interface BackendAuthUserDto {
  id: number | string;
  username: string;
  full_name?: string;
  role: UserRole;
  is_active?: boolean;
  permissions?: string[];
}

export interface BackendPalletDto {
  id: number | string;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  status: PalletStatus;
  storage_location?: string | null;
  created_at?: string;
  updated_at?: string | null;
}

export interface BackendLocationDto {
  id: number | string;
  label: string;
  row: number;
  column: string;
  location_type: 'TRANSFER' | 'STORAGE';
  is_storage_location?: boolean;
  is_occupied?: boolean;
  occupancy_status: 'TRANSFER' | 'OCCUPIED' | 'FREE';
  pallet: BackendPalletDto | null;
}

export interface BackendShuttleDto {
  id: number | string;
  shuttle_id: string;
  name?: string;
  aisle_assignment?: string;
  current_location?: string;
  status: ShuttleOperationalState;
  battery_percentage: number;
  cycles_today?: number;
  last_diagnostic?: string;
  updated_at?: string;
}

export interface BackendOccupancyPointDto {
  date: string;
  date_label: string;
  short_day: string;
  occupied_locations: number;
  free_locations: number;
  total_storage_locations: number;
  occupancy_percentage: number;
  is_today?: boolean;
}

export interface BackendDashboardStatsDto {
  total_storage_locations: number;
  occupied_locations: number;
  free_locations: number;
  occupancy_percentage: number;
  active_pallet_count: number;
  active_shuttle_count: number;
  total_shuttle_count: number;
  occupancy_history: BackendOccupancyPointDto[];
}

export interface BackendManagedUserDto {
  id: number | string;
  user_id?: string;
  username: string;
  full_name?: string;
  role: UserRole;
  is_active?: boolean;
  status?: UserAccountStatus;
  created_at?: string;
}

export function formatDisplayTimestamp(isoString?: string | null): string {
  if (!isoString) return 'Just now';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString;
  }

  const now = new Date();
  const isSameDay =
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate();

  const hours = String(parsed.getHours()).padStart(2, '0');
  const minutes = String(parsed.getMinutes()).padStart(2, '0');

  if (isSameDay) {
    return `Today, ${hours}:${minutes}`;
  }

  const month = parsed.toLocaleString('en-US', { month: 'short' });
  return `${month} ${parsed.getDate()}, ${hours}:${minutes}`;
}

export function mapBackendAuthUser(dto: BackendAuthUserDto): AuthUser {
  return {
    id: String(dto.id),
    username: dto.username,
    role: dto.role,
    displayName: dto.full_name?.trim() || dto.username,
  };
}

export function mapBackendPallet(
  dto: BackendPalletDto,
  fallbackLocation?: string
): Pallet {
  return {
    id: String(dto.id),
    palletNumber: dto.pallet_number,
    barcode: dto.barcode,
    productName: dto.item_name,
    quantity: dto.quantity,
    storageLocation: (dto.storage_location ?? fallbackLocation ?? '').toUpperCase(),
    status: dto.status,
    updatedAt: formatDisplayTimestamp(dto.updated_at),
  };
}

export function mapBackendLocation(dto: BackendLocationDto): WarehouseGridLocation {
  const kind: GridLocationKind =
    dto.location_type === 'TRANSFER' || dto.label.toUpperCase() === 'A1'
      ? 'transfer'
      : 'storage';

  const status: GridLocationStatus =
    kind === 'transfer'
      ? 'transfer'
      : dto.occupancy_status === 'OCCUPIED' || dto.pallet !== null
        ? 'occupied'
        : 'free';

  return {
    code: dto.label.toUpperCase(),
    column: dto.column.toUpperCase() as GridColumnLabel,
    row: dto.row as GridRowLabel,
    kind,
    status,
    pallet: dto.pallet ? mapBackendPallet(dto.pallet, dto.label.toUpperCase()) : null,
  };
}

export function mapBackendShuttle(dto: BackendShuttleDto): ShuttleUnit {
  return {
    id: dto.shuttle_id,
    name: dto.name?.trim() || dto.shuttle_id,
    aisleAssignment: dto.aisle_assignment?.trim() || 'Unassigned',
    currentLocation: dto.current_location?.trim() || 'Unknown',
    state: dto.status,
    batteryPercent: dto.battery_percentage,
    carryingPalletId: null,
    cyclesToday: dto.cycles_today ?? 0,
    lastDiagnostic: dto.last_diagnostic?.trim() || formatDisplayTimestamp(dto.updated_at),
  };
}

export function mapBackendOccupancyPoint(
  dto: BackendOccupancyPointDto
): OccupancyHistoryPoint {
  return {
    dateKey: dto.date,
    dateLabel: dto.date_label,
    shortDay: dto.short_day,
    occupied: dto.occupied_locations,
    free: dto.free_locations,
    total: dto.total_storage_locations,
    occupancyPercentage: dto.occupancy_percentage,
    isToday: Boolean(dto.is_today),
  };
}

export function mapBackendDashboardStats(
  dto: BackendDashboardStatsDto
): DashboardStatistics {
  return {
    totalStorageLocations: dto.total_storage_locations,
    occupiedLocations: dto.occupied_locations,
    freeLocations: dto.free_locations,
    occupancyPercentage: dto.occupancy_percentage,
    activePalletCount: dto.active_pallet_count,
    activeShuttleCount: dto.active_shuttle_count,
    totalShuttleCount: dto.total_shuttle_count,
    occupancyHistory: (dto.occupancy_history ?? []).map(mapBackendOccupancyPoint),
  };
}

export function mapBackendManagedUser(dto: BackendManagedUserDto): ManagedUser {
  const numericId = Number(dto.id);
  const formattedUserId =
    dto.user_id ??
    (Number.isFinite(numericId)
      ? `USR-${String(numericId).padStart(3, '0')}`
      : String(dto.id));

  const status: UserAccountStatus =
    dto.status ?? (dto.is_active === false ? 'inactive' : 'active');

  return {
    id: String(dto.id),
    userId: formattedUserId,
    username: dto.username,
    fullName: dto.full_name?.trim() || dto.username,
    role: dto.role,
    status,
    createdAt: dto.created_at ? dto.created_at.slice(0, 10) : '',
  };
}
