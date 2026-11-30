import type { ReactNode } from 'react';

interface SectionCardProps {
  title: string;
  subtitle?: string;
  headerAction?: ReactNode;
  children: ReactNode;
  noPadding?: boolean;
}

export function SectionCard({
  title,
  subtitle,
  headerAction,
  children,
  noPadding = false,
}: SectionCardProps) {
  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p> : null}
        </div>
        {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
      </div>
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </section>
  );
}
