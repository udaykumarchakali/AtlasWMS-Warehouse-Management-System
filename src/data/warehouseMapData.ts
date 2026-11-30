import type {
  GridColumnLabel,
  GridRowLabel,
  Pallet,
  WarehouseGridLocation,
  WarehouseOccupancyStats,
} from '../types/wms';

export const WAREHOUSE_GRID_COLUMNS: GridColumnLabel[] = ['A', 'B', 'C', 'D', 'E'];

export const WAREHOUSE_GRID_ROWS: GridRowLabel[] = [1, 2, 3, 4, 5];

export const TRANSFER_POINT_CODE = 'A1';

export const STORAGE_LOCATION_CODES: string[] = WAREHOUSE_GRID_ROWS.flatMap((row) =>
  WAREHOUSE_GRID_COLUMNS.map((column) => `${column}${row}`).filter(
    (code) => code !== TRANSFER_POINT_CODE
  )
);

export function buildWarehouseGridLocations(pallets: Pallet[]): WarehouseGridLocation[] {
  const palletByLocation = new Map<string, Pallet>();
  for (const pallet of pallets) {
    if (pallet.storageLocation !== TRANSFER_POINT_CODE) {
      palletByLocation.set(pallet.storageLocation, pallet);
    }
  }

  const locations: WarehouseGridLocation[] = [];

  for (const row of WAREHOUSE_GRID_ROWS) {
    for (const column of WAREHOUSE_GRID_COLUMNS) {
      const code = `${column}${row}`;
      if (code === TRANSFER_POINT_CODE) {
        locations.push({
          code,
          column,
          row,
          kind: 'transfer',
          status: 'transfer',
          pallet: null,
        });
      } else {
        const pallet = palletByLocation.get(code) ?? null;
        locations.push({
          code,
          column,
          row,
          kind: 'storage',
          status: pallet ? 'occupied' : 'free',
          pallet,
        });
      }
    }
  }

  return locations;
}

export function calculateWarehouseOccupancy(
  locations: WarehouseGridLocation[]
): WarehouseOccupancyStats {
  const storageLocations = locations.filter((loc) => loc.kind === 'storage');
  const totalStorageLocations = storageLocations.length;
  const occupiedLocations = storageLocations.filter((loc) => loc.status === 'occupied').length;
  const freeLocations = storageLocations.filter((loc) => loc.status === 'free').length;
  const occupancyPercentage =
    totalStorageLocations > 0
      ? Number(((occupiedLocations / totalStorageLocations) * 100).toFixed(1))
      : 0;

  return {
    totalStorageLocations,
    occupiedLocations,
    freeLocations,
    occupancyPercentage,
  };
}
