import { ShieldAlert } from 'lucide-react';
import type { UserRole } from '../types/auth';

interface AccessDeniedPageProps {
  attemptedPageLabel: string;
  userRole: UserRole;
  fallbackLabel: string;
  onGoToAuthorizedPage: () => void;
}

export function AccessDeniedPage({
  attemptedPageLabel,
  userRole,
  fallbackLabel,
  onGoToAuthorizedPage,
}: AccessDeniedPageProps) {
  return (
    <div className="py-12 flex items-center justify-center">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg p-8 text-center space-y-5">
        <div className="w-12 h-12 mx-auto rounded-md bg-red-50 border border-red-200 text-red-700 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-semibold text-slate-900">Access Denied</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your current role (<span className="font-medium text-slate-900">{userRole}</span>) is not authorized to access the{' '}
            <span className="font-medium text-slate-900">{attemptedPageLabel}</span> page.
          </p>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={onGoToAuthorizedPage}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Go to {fallbackLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
