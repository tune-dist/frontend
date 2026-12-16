'use client';

import type { ReactNode } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
  type ChartEvent,
  type ActiveElement,
} from 'chart.js';
import { cn } from '@/lib/class-names';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

/** Shared Chart.js look (set per chart so other dashboard charts are untouched). */
export const CHART_FONT = { family: 'Manrope, system-ui, sans-serif', weight: 600 as const };
export const GRID_COLOR = '#1c1c21';
export const TICK_COLOR = '#a1a1aa';
export const TOOLTIP = {
  backgroundColor: '#18181b',
  borderColor: '#3f3f46',
  borderWidth: 1,
  padding: 12,
  titleColor: '#fafafa',
  bodyColor: '#d4d4d8',
  footerColor: '#fafafa',
  boxPadding: 4,
  usePointStyle: true,
  titleFont: CHART_FONT,
  bodyFont: CHART_FONT,
  footerFont: CHART_FONT,
};
export const LEGEND_LABELS = {
  usePointStyle: true,
  pointStyle: 'rectRounded' as const,
  boxWidth: 8,
  boxHeight: 8,
  padding: 14,
  color: TICK_COLOR,
  font: CHART_FONT,
};

/** Pointer cursor over clickable chart elements. */
export const pointerOnHover = (event: ChartEvent, elements: ActiveElement[]) => {
  const target = event.native?.target as HTMLElement | undefined;
  if (target) target.style.cursor = elements.length ? 'pointer' : 'default';
};

export function Section({
  title,
  note,
  actions,
  className,
  children,
  busy,
}: {
  title: ReactNode;
  note?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
  busy?: boolean;
}) {
  return (
    <section
      className={cn('glass-card rounded-xl border p-5 hover:border-border hover:bg-card/50 hover:shadow-none', className)}
      aria-busy={busy || undefined}
    >
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{title}</h2>
          {note ? <p className="mt-0.5 text-[13px] text-zinc-500">{note}</p> : null}
        </div>
        {actions}
      </div>
      <div className={cn('transition-opacity', busy && 'opacity-60')}>{children}</div>
    </section>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex flex-wrap gap-1 rounded-[10px] border border-border bg-zinc-900/50 p-1',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'min-h-8 rounded-[7px] px-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground',
            'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500',
            option.value === value && 'bg-primary text-white hover:text-white',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-zinc-800/60', className)} />;
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-zinc-500">{children}</p>;
}

export const ghostButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border bg-transparent px-3.5 text-sm font-semibold text-zinc-300 transition-colors hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500';

export const fieldClass =
  'min-h-10 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 [color-scheme:dark]';

/** Save a Blob as a file. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
