import type { FacilitySettings, NavItem } from '../types/wms';

export const NAVIGATION_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'Operational overview of facility occupancy, pallets, and shuttles',
  },
  {
    id: 'warehouse-map',
    label: 'Warehouse Map',
    description: 'Storage aisle, rack level, and bay occupancy matrix',
  },
  {
    id: 'pallets',
    label: 'Pallets',
    description: 'Tracked pallet units, SKU allocations, and bay assignments',
  },
  {
    id: 'shuttle-status',
    label: 'Shuttle Status',
    description: 'Automated storage and retrieval shuttle fleet state',
  },
  {
    id: 'users',
    label: 'Users',
    description: 'Warehouse personnel and shift assignment directory',
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Account profile, role permissions, and facility preferences',
  },
];

export const DEFAULT_FACILITY_SETTINGS: FacilitySettings = {
  facilityName: 'Northgate Fulfillment Center',
  facilityCode: 'NFC-01',
  timezone: 'UTC-08:00 (Pacific Time)',
  occupancyAlertThreshold: 85,
  defaultBayMaxWeightKg: 1200,
  autoAssignChargingThreshold: 25,
  weightUnit: 'kg',
};
