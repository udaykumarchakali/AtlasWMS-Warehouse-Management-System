import type { ReactNode } from 'react';

export interface TableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  onResetFilters?: () => void;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  emptyTitle = 'No matching records',
  emptyDescription = 'Adjust your search query or selected filter to view records.',
  onResetFilters,
}: DataTableProps<T>) {
  if (data.length === 0) {
    return (
      <div className="py-12 px-5 text-center">
        <p className="text-sm font-medium text-slate-900">{emptyTitle}</p>
        <p className="mt-1 text-xs text-slate-500">{emptyDescription}</p>
        {onResetFilters ? (
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`py-2.5 px-4 text-xs font-semibold text-slate-600 whitespace-nowrap ${
                  column.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {data.map((row) => (
            <tr key={rowKey(row)} className="hover:bg-slate-50/80 transition-colors">
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`py-3 px-4 text-sm text-slate-700 whitespace-nowrap ${
                    column.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                  }`}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
