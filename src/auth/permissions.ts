import type { Permission, UserRole } from '../types/auth';
import type { NavItem, NavRoute } from '../types/wms';

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  Admin: [
    'view_dashboard',
    'view_warehouse_map',
    'view_pallets',
    'load_pallet',
    'unload_pallet',
    'view_shuttle_status',
    'manage_users',
    'view_settings',
    'manage_settings',
  ],
  Auditor: [
    'view_dashboard',
    'view_warehouse_map',
    'view_pallets',
    'view_shuttle_status',
    'view_settings',
  ],
  Technician: [
    'view_warehouse_map',
    'view_pallets',
    'load_pallet',
    'unload_pallet',
    'view_shuttle_status',
    'view_settings',
  ],
};

export const ROUTE_REQUIRED_PERMISSION: Record<NavRoute, Permission> = {
  dashboard: 'view_dashboard',
  'warehouse-map': 'view_warehouse_map',
  pallets: 'view_pallets',
  'shuttle-status': 'view_shuttle_status',
  users: 'manage_users',
  settings: 'view_settings',
};

const ROUTE_TO_PATH: Record<NavRoute, string> = {
  dashboard: '/dashboard',
  'warehouse-map': '/warehouse-map',
  pallets: '/pallets',
  'shuttle-status': '/shuttle-status',
  users: '/users',
  settings: '/settings',
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function canAccessRoute(role: UserRole, route: NavRoute): boolean {
  const required = ROUTE_REQUIRED_PERMISSION[route];
  return hasPermission(role, required);
}

export function getAuthorizedNavItems(role: UserRole, items: NavItem[]): NavItem[] {
  return items.filter((item) => canAccessRoute(role, item.id));
}

export function getDefaultRouteForRole(role: UserRole): NavRoute {
  return canAccessRoute(role, 'dashboard') ? 'dashboard' : 'warehouse-map';
}

export function getPathnameForRoute(route: NavRoute): string {
  return ROUTE_TO_PATH[route];
}

export function getRouteFromPathname(pathname: string): NavRoute | null {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/' || normalized === '/login') {
    return null;
  }
  const match = (Object.entries(ROUTE_TO_PATH) as [NavRoute, string][]).find(
    ([, path]) => path === normalized
  );
  return match ? match[0] : null;
}
