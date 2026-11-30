import type { AuthUser, LoginCredentials, UserRole } from './auth';
import type { OccupancyHistoryPoint } from '../data/occupancyHistoryData';
import type {
  FacilitySettings,
  LoadPalletInput,
  Pallet,
  PalletStatus,
  ShuttleUnit,
  WarehouseGridLocation,
  WarehouseOccupancyStats,
} from './wms';
import type {
  CreateUserInput,
  ManagedUser,
  UpdateUserInput,
  UserAccountStatus,
} from './userManagement';

/**
 * Canonical User interface prepared for Django REST Framework user & auth endpoints.
 */
export interface User {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  status: UserAccountStatus;
  createdAt?: string;
}

/**
 * Canonical Warehouse Location interface representing each coordinate in the 5x5 grid.
 * A1 is the transfer point; A2-E5 are the 24 storage locations.
 */
export type WarehouseLocation = WarehouseGridLocation;

/**
 * Canonical Shuttle interface for the AS/RS shuttle fleet monitoring endpoints.
 */
export type Shuttle = ShuttleUnit;

/**
 * Canonical Dashboard Statistics payload returned by the Auditor Dashboard API.
 */
export interface DashboardStatistics extends WarehouseOccupancyStats {
  activePalletCount: number;
  activeShuttleCount: number;
  totalShuttleCount: number;
  occupancyHistory: OccupancyHistoryPoint[];
}

export type {
  AuthUser,
  CreateUserInput,
  FacilitySettings,
  LoadPalletInput,
  LoginCredentials,
  ManagedUser,
  OccupancyHistoryPoint,
  Pallet,
  PalletStatus,
  ShuttleUnit,
  UpdateUserInput,
  UserAccountStatus,
  UserRole,
  WarehouseOccupancyStats,
};

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken?: string;
}

export interface PalletQueryParams {
  search?: string;
  storageLocation?: string;
  status?: PalletStatus | 'all';
}

export interface LoadPalletRequest extends LoadPalletInput {}

export interface UnloadPalletRequest {
  storageLocation: string;
}

export interface UnloadPalletResponse {
  unloadedPallet: Pallet;
  locationCode: string;
}

export interface ToggleUserStatusRequest {
  status: UserAccountStatus;
}

export interface ApiErrorPayload {
  status: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
}

export type ApiServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorPayload };
