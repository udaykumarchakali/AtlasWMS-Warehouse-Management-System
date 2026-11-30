import { useState, type ReactNode } from 'react';
import { NAVIGATION_ITEMS } from '../../data/mockWmsData';
import type { AuthUser } from '../../types/auth';
import type { NavItem, NavRoute } from '../../types/wms';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

interface DashboardLayoutProps {
  navItems: NavItem[];
  activeRoute: NavRoute;
  homeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  facilityName: string;
  facilityCode: string;
  user: AuthUser;
  onLogout: () => void;
  children: ReactNode;
}

export function DashboardLayout({
  navItems,
  activeRoute,
  homeRoute,
  onNavigate,
  facilityName,
  facilityCode,
  user,
  onLogout,
  children,
}: DashboardLayoutProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const currentNavItem =
    NAVIGATION_ITEMS.find((item) => item.id === activeRoute) ?? NAVIGATION_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        items={navItems}
        activeRoute={activeRoute}
        homeRoute={homeRoute}
        onNavigate={onNavigate}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        facilityName={facilityName}
        facilityCode={facilityCode}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          facilityCode={facilityCode}
          pageTitle={currentNavItem.label}
          homeRoute={homeRoute}
          user={user}
          onOpenMobileMenu={() => setIsMobileOpen(true)}
          onNavigate={onNavigate}
          onLogout={onLogout}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
