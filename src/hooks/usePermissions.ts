import { useCallback, useMemo } from 'react';
import {
  canAccessRoute,
  getAuthorizedNavItems,
  getDefaultRouteForRole,
  hasPermission,
} from '../auth/permissions';
import { useAuth } from '../context/AuthContext';
import { NAVIGATION_ITEMS } from '../data/mockWmsData';
import type { Permission } from '../types/auth';
import type { NavRoute } from '../types/wms';

export function usePermissions() {
  const { user } = useAuth();
  const role = user?.role ?? null;

  const can = useCallback(
    (permission: Permission): boolean => {
      if (!role) return false;
      return hasPermission(role, permission);
    },
    [role]
  );

  const canAccess = useCallback(
    (route: NavRoute): boolean => {
      if (!role) return false;
      return canAccessRoute(role, route);
    },
    [role]
  );

  const authorizedNavItems = useMemo(() => {
    if (!role) return [];
    return getAuthorizedNavItems(role, NAVIGATION_ITEMS);
  }, [role]);

  const defaultRoute: NavRoute = useMemo(() => {
    if (!role) return 'dashboard';
    return getDefaultRouteForRole(role);
  }, [role]);

  return {
    role,
    can,
    canAccess,
    authorizedNavItems,
    defaultRoute,
  };
}
