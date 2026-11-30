/**
 * Central API configuration for Django REST Framework (DRF) integration.
 */

const rawBaseUrl =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ||
  'http://127.0.0.1:8000/api';

export const API_CONFIG = {
  baseUrl: rawBaseUrl.replace(/\/+$/, ''),
  timeoutMs: 15000,
  useMockData: false,
  tokenStorageKeys: {
    access: 'atlaswms_access_token',
    refresh: 'atlaswms_refresh_token',
  },
  defaultHeaders: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
} as const;

export const API_ENDPOINTS = {
  auth: {
    login: '/auth/login/',
    logout: '/auth/logout/',
    me: '/auth/me/',
    refresh: '/auth/token/refresh/',
  },
  warehouse: {
    locations: '/warehouse/locations/',
    locationDetail: (code: string) => `/warehouse/locations/${encodeURIComponent(code)}/`,
  },
  pallets: {
    list: '/pallets/',
    detail: (id: string) => `/pallets/${encodeURIComponent(id)}/`,
    load: '/pallets/load/',
    unload: '/pallets/unload/',
  },
  shuttles: {
    list: '/shuttles/',
    detail: (id: string) => `/shuttles/${encodeURIComponent(id)}/`,
  },
  dashboard: {
    stats: '/dashboard/stats/',
    occupancyHistory: '/dashboard/occupancy-history/',
  },
  users: {
    list: '/users/',
    create: '/users/',
    detail: (id: string) => `/users/${encodeURIComponent(id)}/`,
    updateStatus: (id: string) => `/users/${encodeURIComponent(id)}/status/`,
  },
  settings: {
    facility: '/settings/facility/',
  },
} as const;

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_CONFIG.baseUrl}${normalizedPath}`;
}
