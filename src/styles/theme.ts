import type {
  PalletStatus,
  ShuttleOperationalState,
} from '../types/wms';

export type SemanticTone = 'nominal' | 'info' | 'warning' | 'danger' | 'neutral';

export interface StatusPresentation {
  label: string;
  tone: SemanticTone;
}

export const TONE_TEXT_CLASS: Record<SemanticTone, string> = {
  nominal: 'text-emerald-700',
  info: 'text-blue-700',
  warning: 'text-amber-700',
  danger: 'text-red-700',
  neutral: 'text-slate-600',
};

export const PALLET_STATUS_META: Record<PalletStatus, StatusPresentation> = {
  stored: { label: 'Stored', tone: 'nominal' },
  staged: { label: 'Staged', tone: 'warning' },
  hold: { label: 'Hold', tone: 'danger' },
};

export const SHUTTLE_STATE_META: Record<ShuttleOperationalState, StatusPresentation> = {
  active: { label: 'Active', tone: 'nominal' },
  idle: { label: 'Idle', tone: 'neutral' },
  charging: { label: 'Charging', tone: 'warning' },
  maintenance: { label: 'Maintenance', tone: 'danger' },
};
