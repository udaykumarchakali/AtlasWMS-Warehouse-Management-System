import {
  Cpu,
  LayoutDashboard,
  Map,
  Package,
  Settings,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import type { NavItem, NavRoute } from '../../types/wms';

interface SidebarProps {
  items: NavItem[];
  activeRoute: NavRoute;
  homeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  facilityName: string;
  facilityCode: string;
}

function getNavIcon(route: NavRoute) {
  const iconClass = 'w-4 h-4 shrink-0';
  switch (route) {
    case 'dashboard':
      return <LayoutDashboard className={iconClass} aria-hidden="true" />;
    case 'warehouse-map':
      return <Map className={iconClass} aria-hidden="true" />;
    case 'pallets':
      return <Package className={iconClass} aria-hidden="true" />;
    case 'shuttle-status':
      return <Cpu className={iconClass} aria-hidden="true" />;
    case 'users':
      return <Users className={iconClass} aria-hidden="true" />;
    case 'settings':
      return <Settings className={iconClass} aria-hidden="true" />;
  }
}

export function Sidebar({
  items,
  activeRoute,
  homeRoute,
  onNavigate,
  isMobileOpen,
  onCloseMobile,
  facilityName,
  facilityCode,
}: SidebarProps) {
  const handleSelect = (route: NavRoute) => {
    onNavigate(route);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100">
      <div className="h-16 px-5 border-b border-slate-800 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => handleSelect(homeRoute)}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded cursor-pointer"
        >
          <span className="w-8 h-8 rounded-md bg-blue-600 flex items-center justify-center text-white shrink-0">
            <Warehouse className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-tight text-white whitespace-nowrap">
            AtlasWMS
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 text-slate-400 hover:text-white rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary navigation">
        {items.map((item) => {
          const isActive = item.id === activeRoute;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full min-h-[44px] px-3 py-2.5 rounded-md flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {getNavIcon(item.id)}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-slate-800 shrink-0">
        <p className="text-xs font-medium text-slate-200 truncate">{facilityName}</p>
        <p className="mt-0.5 text-xs text-slate-400 font-mono tabular-nums">{facilityCode}</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-800">
        {navContent}
      </aside>

      {isMobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10 shadow-xl">
            {navContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
