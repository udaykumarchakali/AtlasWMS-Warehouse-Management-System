import type { ReactNode } from 'react';
import { NAVIGATION_ITEMS } from '../../data/mockWmsData';
import { usePermissions } from '../../hooks/usePermissions';
import { AccessDeniedPage } from '../../pages/AccessDeniedPage';
import type { NavRoute } from '../../types/wms';

interface RoleProtectedRouteProps {
  route: NavRoute;
  onNavigate: (route: NavRoute) => void;
  children: ReactNode;
}

export function RoleProtectedRoute({
  route,
  onNavigate,
  children,
}: RoleProtectedRouteProps) {
  const { role, canAccess, defaultRoute } = usePermissions();

  if (!role) {
    return null;
  }

  if (!canAccess(route)) {
    const attemptedLabel =
      NAVIGATION_ITEMS.find((item) => item.id === route)?.label ?? route;
    const fallbackLabel =
      NAVIGATION_ITEMS.find((item) => item.id === defaultRoute)?.label ?? 'Home';

    return (
      <AccessDeniedPage
        attemptedPageLabel={attemptedLabel}
        userRole={role}
        fallbackLabel={fallbackLabel}
        onGoToAuthorizedPage={() => onNavigate(defaultRoute)}
      />
    );
  }

  return <>{children}</>;
}
