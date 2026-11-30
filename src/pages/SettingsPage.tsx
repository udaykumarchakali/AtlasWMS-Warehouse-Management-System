import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Shield, UserCheck, X } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { SectionCard } from '../components/ui/SectionCard';
import { StatusText } from '../components/ui/StatusText';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_FACILITY_SETTINGS } from '../data/mockWmsData';
import { usePermissions } from '../hooks/usePermissions';
import type { UserRole } from '../types/auth';
import type { FacilitySettings } from '../types/wms';

interface SettingsPageProps {
  settings: FacilitySettings;
  onUpdateSettings: (next: FacilitySettings) => void;
}

const ROLE_ACCESS_SUMMARIES: Record<UserRole, string[]> = {
  Admin: [
    'Full access to Auditor Dashboard, Warehouse Map, Pallets, and Shuttle Status',
    'Authorized to load pallets into free storage bays (A2–E5) and unload pallets via A1',
    'Authorized to create, edit, and activate/deactivate warehouse user accounts',
    'Authorized to manage local facility configuration preferences',
  ],
  Auditor: [
    'Read-only access to Auditor Dashboard, Warehouse Map, Pallets, and Shuttle Status',
    'Authorized to inspect 7-day occupancy history and detailed pallet records',
    'Cannot load pallets, unload pallets, or manage user accounts',
  ],
  Technician: [
    'Access to Warehouse Map, Pallets, and Shuttle Status',
    'Authorized to load pallets into free storage bays (A2–E5) and unload pallets via A1',
    'Cannot access the Auditor Dashboard or User Management',
  ],
};

export function SettingsPage({ settings, onUpdateSettings }: SettingsPageProps) {
  const { user } = useAuth();
  const { can } = usePermissions();
  const canManageSettings = can('manage_settings');

  const [draft, setDraft] = useState<FacilitySettings>(settings);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canManageSettings) return;

    const trimmedName = draft.facilityName.trim();
    const trimmedCode = draft.facilityCode.trim().toUpperCase();

    if (!trimmedName) {
      setSavedFeedback(null);
      setValidationError('Facility Name is required.');
      return;
    }

    if (!trimmedCode) {
      setSavedFeedback(null);
      setValidationError('Facility Code is required.');
      return;
    }

    if (
      !Number.isFinite(draft.occupancyAlertThreshold) ||
      draft.occupancyAlertThreshold < 50 ||
      draft.occupancyAlertThreshold > 99
    ) {
      setSavedFeedback(null);
      setValidationError('Occupancy Alert (%) must be between 50 and 99.');
      return;
    }

    if (
      !Number.isFinite(draft.defaultBayMaxWeightKg) ||
      draft.defaultBayMaxWeightKg < 200 ||
      draft.defaultBayMaxWeightKg > 5000
    ) {
      setSavedFeedback(null);
      setValidationError('Default Bay Max weight must be between 200 and 5000.');
      return;
    }

    if (
      !Number.isFinite(draft.autoAssignChargingThreshold) ||
      draft.autoAssignChargingThreshold < 10 ||
      draft.autoAssignChargingThreshold > 50
    ) {
      setSavedFeedback(null);
      setValidationError('Auto-Charge Battery (%) must be between 10 and 50.');
      return;
    }

    const normalized: FacilitySettings = {
      ...draft,
      facilityName: trimmedName,
      facilityCode: trimmedCode,
    };

    setDraft(normalized);
    setValidationError(null);
    onUpdateSettings(normalized);
    setSavedFeedback('Facility preferences updated for this session.');
  };

  const handleReset = () => {
    if (!canManageSettings) return;
    setDraft(DEFAULT_FACILITY_SETTINGS);
    onUpdateSettings(DEFAULT_FACILITY_SETTINGS);
    setValidationError(null);
    setSavedFeedback('Preferences restored to default values.');
  };

  if (!user) {
    return null;
  }

  const roleSummaryItems = ROLE_ACCESS_SUMMARIES[user.role];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="View your account profile and role permissions within the Warehouse Management System."
      />

      <div className="space-y-6 max-w-3xl">
        <SectionCard
          title="Profile Information"
          subtitle="Details for your currently signed-in warehouse account"
          headerAction={<StatusText label="Active Session" tone="nominal" />}
        >
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
                <span className="block text-xs font-medium text-slate-500">
                  Username
                </span>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
                  {user.username}
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
                <span className="block text-xs font-medium text-slate-500">
                  Full Name
                </span>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {user.displayName}
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
                <span className="block text-xs font-medium text-slate-500">
                  Role
                </span>
                <p className="mt-1 text-sm font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                  <span>{user.role}</span>
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 mb-2.5">
                <UserCheck className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <span>Assigned Role Permissions ({user.role})</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {roleSummaryItems.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </SectionCard>

        {canManageSettings ? (
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            {validationError ? (
              <div
                role="alert"
                className="px-4 py-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                  <span>{validationError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setValidationError(null)}
                  aria-label="Dismiss error message"
                  className="p-1 text-red-700 hover:text-red-950 rounded cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : null}

            {savedFeedback ? (
              <div
                role="status"
                className="px-4 py-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>{savedFeedback}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSavedFeedback(null)}
                  aria-label="Dismiss saved feedback"
                  className="p-1 text-emerald-700 hover:text-emerald-950 rounded cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : null}

            <SectionCard
              title="Facility Identification"
              subtitle="Admin configuration displayed across the workspace navigation (session state)"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="block text-xs font-medium text-slate-700 mb-1.5">
                    Facility Name <span className="text-red-600">*</span>
                  </span>
                  <input
                    type="text"
                    value={draft.facilityName}
                    onChange={(e) => {
                      setSavedFeedback(null);
                      setValidationError(null);
                      setDraft({ ...draft, facilityName: e.target.value });
                    }}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-700 mb-1.5">
                    Facility Code <span className="text-red-600">*</span>
                  </span>
                  <input
                    type="text"
                    value={draft.facilityCode}
                    onChange={(e) => {
                      setSavedFeedback(null);
                      setValidationError(null);
                      setDraft({ ...draft, facilityCode: e.target.value });
                    }}
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="block text-xs font-medium text-slate-700 mb-1.5">
                    Facility Timezone
                  </span>
                  <select
                    value={draft.timezone}
                    onChange={(e) => {
                      setSavedFeedback(null);
                      setValidationError(null);
                      setDraft({ ...draft, timezone: e.target.value });
                    }}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  >
                    <option value="UTC-08:00 (Pacific Time)">UTC-08:00 (Pacific Time)</option>
                    <option value="UTC-05:00 (Eastern Time)">UTC-05:00 (Eastern Time)</option>
                    <option value="UTC+00:00 (UTC)">UTC+00:00 (UTC)</option>
                    <option value="UTC+01:00 (Central European Time)">UTC+01:00 (Central European Time)</option>
                  </select>
                </label>
              </div>
            </SectionCard>

            <SectionCard
              title="Operational Thresholds"
              subtitle="Session defaults for capacity warnings and shuttle battery dispatch"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block">
                  <span className="block text-xs font-medium text-slate-700 mb-1.5">
                    Occupancy Alert (%)
                  </span>
                  <input
                    type="number"
                    min={50}
                    max={99}
                    value={draft.occupancyAlertThreshold}
                    onChange={(e) => {
                      setSavedFeedback(null);
                      setValidationError(null);
                      setDraft({
                        ...draft,
                        occupancyAlertThreshold: Number(e.target.value) || 0,
                      });
                    }}
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-700 mb-1.5">
                    Default Bay Max ({draft.weightUnit})
                  </span>
                  <input
                    type="number"
                    min={200}
                    max={5000}
                    step={50}
                    value={draft.defaultBayMaxWeightKg}
                    onChange={(e) => {
                      setSavedFeedback(null);
                      setValidationError(null);
                      setDraft({
                        ...draft,
                        defaultBayMaxWeightKg: Number(e.target.value) || 0,
                      });
                    }}
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-slate-700 mb-1.5">
                    Auto-Charge Battery (%)
                  </span>
                  <input
                    type="number"
                    min={10}
                    max={50}
                    value={draft.autoAssignChargingThreshold}
                    onChange={(e) => {
                      setSavedFeedback(null);
                      setValidationError(null);
                      setDraft({
                        ...draft,
                        autoAssignChargingThreshold: Number(e.target.value) || 0,
                      });
                    }}
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </label>
              </div>
            </SectionCard>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                Reset Defaults
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                Save Preferences
              </button>
            </div>
          </form>
        ) : (
          <SectionCard
            title="Facility Information"
            subtitle="Read-only warehouse site parameters configured by an Administrator"
          >
            <dl className="divide-y divide-slate-200 text-sm">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Facility Name</dt>
                <dd className="font-medium text-slate-900">{settings.facilityName}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Facility Code</dt>
                <dd className="font-mono font-medium text-slate-900">{settings.facilityCode}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Timezone</dt>
                <dd className="text-slate-700">{settings.timezone}</dd>
              </div>
            </dl>
          </SectionCard>
        )}
      </div>
    </div>
  );
}
