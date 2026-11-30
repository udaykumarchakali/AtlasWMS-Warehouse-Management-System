import {
  WAREHOUSE_GRID_COLUMNS,
  WAREHOUSE_GRID_ROWS,
} from '../../data/warehouseMapData';
import type { WarehouseGridLocation } from '../../types/wms';
import { WarehouseLocationCell } from './WarehouseLocationCell';

interface WarehouseGridProps {
  locations: WarehouseGridLocation[];
  selectedLocationCode: string | null;
  onSelectLocation: (location: WarehouseGridLocation) => void;
}

export function WarehouseGrid({
  locations,
  selectedLocationCode,
  onSelectLocation,
}: WarehouseGridProps) {
  const locationMap = new Map<string, WarehouseGridLocation>();
  for (const loc of locations) {
    locationMap.set(loc.code, loc);
  }

  return (
    <div className="overflow-x-auto pb-1">
      <div className="min-w-[540px]">
        <div className="grid grid-cols-[2rem_repeat(5,minmax(0,1fr))] gap-2.5 mb-2.5 items-center">
          <div aria-hidden="true" />
          {WAREHOUSE_GRID_COLUMNS.map((col) => (
            <div
              key={col}
              className="text-center font-mono text-xs font-semibold text-slate-500 py-1 bg-slate-50 border border-slate-200 rounded"
            >
              Col {col}
            </div>
          ))}
        </div>

        <div className="space-y-2.5">
          {WAREHOUSE_GRID_ROWS.map((row) => (
            <div
              key={row}
              className="grid grid-cols-[2rem_repeat(5,minmax(0,1fr))] gap-2.5 items-stretch"
            >
              <div className="flex items-center justify-center font-mono text-xs font-semibold text-slate-500 bg-slate-50 border border-slate-200 rounded tabular-nums">
                {row}
              </div>

              {WAREHOUSE_GRID_COLUMNS.map((col) => {
                const code = `${col}${row}`;
                const location = locationMap.get(code);
                if (!location) {
                  return <div key={code} className="min-h-[92px]" />;
                }

                return (
                  <WarehouseLocationCell
                    key={location.code}
                    location={location}
                    isSelected={selectedLocationCode === location.code}
                    onSelect={onSelectLocation}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
