import { ChevronRight, LogOut, Menu } from 'lucide-react';
import type { AuthUser } from '../../types/auth';
import type { NavRoute } from '../../types/wms';

interface TopBarProps {
  facilityCode: string;
  pageTitle: string;
  homeRoute: NavRoute;
  user: AuthUser;
  onOpenMobileMenu: () => void;
  onNavigate: (route: NavRoute) => void;
  onLogout: () => void;
}

export function TopBar({
  facilityCode,
  pageTitle,
  homeRoute,
  user,
  onOpenMobileMenu,
  onNavigate,
  onLogout,
}: TopBarProps) {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
          <button
            type="button"
            onClick={() => onNavigate(homeRoute)}
            className="hidden sm:inline-flex text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 font-mono text-xs cursor-pointer"
          >
            {facilityCode}
          </button>
          <ChevronRight className="hidden sm:block w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <span className="font-medium text-slate-900 truncate">{pageTitle}</span>
        </nav>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <div
          className="text-xs text-slate-600 whitespace-nowrap flex items-center gap-1.5"
          aria-label={`Signed in as ${user.username}, role ${user.role}`}
        >
          <span className="font-mono font-medium text-slate-900">{user.username}</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="text-slate-600">{user.role}</span>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 hover:text-slate-900 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}
