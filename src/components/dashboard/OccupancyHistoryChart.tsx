import { useState } from 'react';
import type { OccupancyHistoryPoint } from '../../data/occupancyHistoryData';

interface OccupancyHistoryChartProps {
  data: OccupancyHistoryPoint[];
  maxCapacity: number;
}

export function OccupancyHistoryChart({
  data,
  maxCapacity,
}: OccupancyHistoryChartProps) {
  const [activeDateKey, setActiveDateKey] = useState<string>(
    data[data.length - 1]?.dateKey ?? ''
  );

  const selectedPoint =
    data.find((point) => point.dateKey === activeDateKey) ??
    data[data.length - 1];

  const yAxisTicks = [maxCapacity, Math.round(maxCapacity * 0.75), Math.round(maxCapacity * 0.5), Math.round(maxCapacity * 0.25), 0];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700">
          <div className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-xs bg-red-600 shrink-0" aria-hidden="true" />
            <span className="font-medium text-slate-900">Occupied Locations</span>
          </div>
          <div className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-xs bg-emerald-600 shrink-0" aria-hidden="true" />
            <span className="font-medium text-slate-900">Free Locations</span>
          </div>
        </div>

        {selectedPoint ? (
          <div className="text-xs text-slate-600 tabular-nums font-mono bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5">
            <span className="font-semibold text-slate-900">
              {selectedPoint.dateLabel} ({selectedPoint.shortDay})
            </span>
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            <span className="text-red-700">Occupied: {selectedPoint.occupied}</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            <span className="text-emerald-700">Free: {selectedPoint.free}</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            <span className="text-slate-800">{selectedPoint.occupancyPercentage}%</span>
          </div>
        ) : null}
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[540px]">
          <div className="flex gap-3">
            <div className="flex flex-col justify-between items-end pr-1 pb-11 pt-2 w-12 shrink-0 text-[11px] font-mono text-slate-500 tabular-nums select-none">
              {yAxisTicks.map((tick) => (
                <span key={tick} className="leading-none">
                  {tick}
                </span>
              ))}
            </div>

            <div className="flex-1 flex flex-col">
              <div className="relative h-60 border-l border-b border-slate-300 pt-2">
                <div
                  className="absolute inset-0 top-2 flex flex-col justify-between pointer-events-none"
                  aria-hidden="true"
                >
                  {yAxisTicks.map((tick, index) => (
                    <div
                      key={tick}
                      className={`w-full ${
                        index === yAxisTicks.length - 1
                          ? 'border-b border-transparent'
                          : 'border-t border-dashed border-slate-200'
                      }`}
                    />
                  ))}
                </div>

                <div className="relative z-10 h-full grid grid-cols-7 gap-2 px-2 items-end">
                  {data.map((point) => {
                    const occupiedHeightPct =
                      maxCapacity > 0 ? (point.occupied / maxCapacity) * 100 : 0;
                    const freeHeightPct =
                      maxCapacity > 0 ? (point.free / maxCapacity) * 100 : 0;
                    const isSelected = selectedPoint?.dateKey === point.dateKey;

                    return (
                      <button
                        key={point.dateKey}
                        type="button"
                        onClick={() => setActiveDateKey(point.dateKey)}
                        onMouseEnter={() => setActiveDateKey(point.dateKey)}
                        aria-label={`${point.dateLabel} (${point.shortDay}): ${point.occupied} occupied, ${point.free} free, ${point.occupancyPercentage}% occupancy`}
                        className={`h-full flex items-end justify-center gap-1.5 px-1.5 pt-5 rounded-t transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          isSelected ? 'bg-slate-100/80' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <div className="h-full flex flex-col justify-end items-center w-5 sm:w-6">
                          <span className="mb-1 font-mono text-[11px] font-semibold text-red-700 tabular-nums leading-none">
                            {point.occupied}
                          </span>
                          <div
                            className="w-full bg-red-600 rounded-t-xs transition-all"
                            style={{ height: `${occupiedHeightPct}%` }}
                          />
                        </div>

                        <div className="h-full flex flex-col justify-end items-center w-5 sm:w-6">
                          <span className="mb-1 font-mono text-[11px] font-semibold text-emerald-700 tabular-nums leading-none">
                            {point.free}
                          </span>
                          <div
                            className="w-full bg-emerald-600 rounded-t-xs transition-all"
                            style={{ height: `${freeHeightPct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2 px-2 pt-2.5">
                {data.map((point) => {
                  const isSelected = selectedPoint?.dateKey === point.dateKey;
                  return (
                    <div
                      key={point.dateKey}
                      className="text-center leading-tight"
                    >
                      <div
                        className={`text-xs font-medium tabular-nums ${
                          point.isToday || isSelected
                            ? 'text-slate-900 font-semibold'
                            : 'text-slate-700'
                        }`}
                      >
                        {point.dateLabel}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {point.shortDay}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 pl-14">
            <span>Y-Axis: Storage Locations (0–{maxCapacity} bays)</span>
            <span>X-Axis: Date (Last 7 Days)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
