'use client';

import { Disc3, IndianRupee, Store, UserRound } from 'lucide-react';
import type { FinanceMeta, FinanceOverview } from '@/lib/api/finance';
import { colorFor } from '@/lib/stream-analytics/colors';
import { formatInr } from '@/lib/royalties/format';
import type { FinanceFilterKey } from '@/lib/royalties/finance-state';
import { cn } from '@/lib/class-names';
import { fieldClass, ghostButton, Skeleton } from '@/components/analytics/stream/ui';
import { ChangeBadge, Kpi, Meter } from './finance-ui';

const FILTERS: Array<{ key: FinanceFilterKey; label: string; all: string; option: keyof FinanceMeta['options'] }> = [
  { key: 'release', label: 'Release', all: 'All releases', option: 'releases' },
  { key: 'artist', label: 'Artist', all: 'All artists', option: 'artists' },
  { key: 'label', label: 'Label', all: 'All labels', option: 'labels' },
  { key: 'store', label: 'Store', all: 'All stores', option: 'stores' },
];

export function FinanceFilters({
  meta,
  values,
  canReset,
  onChange,
  onReset,
}: {
  meta: FinanceMeta;
  values: Record<FinanceFilterKey, string>;
  canReset: boolean;
  onChange: (key: FinanceFilterKey, value: string) => void;
  onReset: () => void;
}) {
  return (
    <div className="glass-card mb-4 grid grid-cols-1 items-end gap-3 rounded-xl border p-4 hover:border-border hover:bg-card/50 hover:shadow-none sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
      {FILTERS.map((filter) => {
        const options = meta.options[filter.option];
        const value = values[filter.key];
        // A value from an old link that no longer exists still shows, so it can be cleared.
        const missing = value && !options.some((o) => o.key === value);
        return (
          <label key={filter.key} className="grid min-w-0 gap-1 text-xs font-semibold text-zinc-500">
            {filter.label}
            <select
              className={cn(fieldClass, 'w-full min-w-0')}
              value={value}
              onChange={(event) => onChange(filter.key, event.target.value)}
            >
              <option value="">{filter.all}</option>
              {missing ? <option value={value}>Not available</option> : null}
              {options.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        );
      })}
      <button type="button" className={ghostButton} onClick={onReset} disabled={!canReset}>
        Reset filters
      </button>
    </div>
  );
}

export function FinanceKpis({ overview }: { overview?: FinanceOverview }) {
  const s = overview?.summary;
  if (!overview || !s) {
    return (
      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[132px] rounded-xl" />
        ))}
      </div>
    );
  }

  const shareText = (item: { amount: number; share: number } | null) =>
    item ? `${formatInr(item.amount)} · ${Math.round(item.share)}% of earnings` : 'No earnings';

  return (
    <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi
        label="Earnings in period"
        icon={IndianRupee}
        value={formatInr(s.amount)}
        sub={
          <ChangeBadge
            change={s.change}
            amount={s.amount}
            previous={s.previous}
            hasPrevious={!!overview.range?.hasPrevious}
            long
          />
        }
      />
      <Kpi
        label="Top Store"
        icon={Store}
        value={s.topStore?.label ?? '–'}
        title={s.topStore?.label}
        sub={
          <>
            <div className="mb-1.5 mt-1">
              <Meter
                percent={s.topStore?.share ?? 0}
                color={s.topStore ? colorFor('dsp', s.topStore.key, 0) : undefined}
              />
            </div>
            {shareText(s.topStore)}
          </>
        }
      />
      <Kpi
        label="Top Release"
        icon={Disc3}
        value={s.topRelease?.label ?? '–'}
        title={s.topRelease?.label}
        sub={shareText(s.topRelease)}
      />
      <Kpi
        label="Top Artist"
        icon={UserRound}
        value={s.topArtist?.label ?? '–'}
        title={s.topArtist?.label}
        sub={shareText(s.topArtist)}
      />
    </div>
  );
}
