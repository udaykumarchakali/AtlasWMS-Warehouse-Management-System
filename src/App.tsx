import { useCallback, useEffect, useState } from 'react';
import {
  getPathnameForRoute,
  getRouteFromPathname,
} from './auth/permissions';
import { RoleProtectedRoute } from './components/auth/RoleProtectedRoute';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { useAuth } from './context/AuthContext';
import { DEFAULT_FACILITY_SETTINGS } from './data/mockWmsData';
import { usePermissions } from './hooks/usePermissions';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { PalletsPage } from './pages/PalletsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ShuttleStatusPage } from './pages/ShuttleStatusPage';
import { UsersPage } from './pages/UsersPage';
import { WarehouseMapPage } from './pages/WarehouseMapPage';
import type { FacilitySettings, NavRoute } from './types/wms';

export default function App() {
  const { user, isAuthenticated, isCheckingSession, logout } = useAuth();
  const { authorizedNavItems, defaultRoute } = usePermissions();

  const [activeRoute, setActiveRoute] = useState<NavRoute>(() => {
    const fromUrl = getRouteFromPathname(window.location.pathname);
    return fromUrl ?? 'dashboard';
  });

  const [facilitySettings, setFacilitySettings] = useState<FacilitySettings>(
    DEFAULT_FACILITY_SETTINGS
  );

  const navigate = useCallback((route: NavRoute) => {
    setActiveRoute(route);
    const targetPath = getPathnameForRoute(route);
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
  }, []);

  // Sync browser back/forward navigation with activeRoute
  useEffect(() => {
    const handlePopState = () => {
      if (!isAuthenticated) return;
      const fromUrl = getRouteFromPathname(window.location.pathname);
      setActiveRoute(fromUrl ?? defaultRoute);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isAuthenticated, defaultRoute]);

  // Redirect unauthenticated users to /login; after login normalize / or /login to role's defaultRoute
  useEffect(() => {
    if (isCheckingSession) {
      return;
    }

    if (!isAuthenticated || !user) {
      if (window.location.pathname !== '/login') {
        window.history.replaceState(null, '', '/login');
      }
      return;
    }

    const fromUrl = getRouteFromPathname(window.location.pathname);
    if (!fromUrl) {
      setActiveRoute(defaultRoute);
      window.history.replaceState(null, '', getPathnameForRoute(defaultRoute));
    } else {
      setActiveRoute(fromUrl);
    }
  }, [isCheckingSession, isAuthenticated, user, defaultRoute]);

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <div className="text-center space-y-2">
          <div className="w-7 h-7 mx-auto border-2 border-slate-300 border-t-blue-600 rounded-full animate-spin" />
          <p className="text-xs font-medium text-slate-600">
            Verifying warehouse session...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <LoginPage />;
  }

  const handleLogout = () => {
    logout();
    setActiveRoute('dashboard');
    window.history.replaceState(null, '', '/login');
  };

  const renderActivePage = () => {
    let pageContent;
    switch (activeRoute) {
      case 'dashboard':
        pageContent = <DashboardPage onNavigate={navigate} />;
        break;
      case 'warehouse-map':
        pageContent = <WarehouseMapPage />;
        break;
      case 'pallets':
        pageContent = <PalletsPage />;
        break;
      case 'shuttle-status':
        pageContent = <ShuttleStatusPage />;
        break;
      case 'users':
        pageContent = <UsersPage />;
        break;
      case 'settings':
        pageContent = (
          <SettingsPage
            settings={facilitySettings}
            onUpdateSettings={setFacilitySettings}
          />
        );
        break;
    }

    return (
      <RoleProtectedRoute route={activeRoute} onNavigate={navigate}>
        {pageContent}
      </RoleProtectedRoute>
    );
  };

  return (
    <DashboardLayout
      navItems={authorizedNavItems}
      activeRoute={activeRoute}
      homeRoute={defaultRoute}
      onNavigate={navigate}
      facilityName={facilitySettings.facilityName}
      facilityCode={facilitySettings.facilityCode}
      user={user}
      onLogout={handleLogout}
    >
      {renderActivePage()}
    </DashboardLayout>
  );
}
