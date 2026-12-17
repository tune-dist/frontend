'use client';

import { X } from 'lucide-react';
import type { FilterParams, StreamMeta } from '@/lib/api/stream-analytics';
import {
  DATE_PRESETS,
  formatDate,
  PRESET_LABELS,
  type DatePreset,
  type FilterKey,
  type StreamPageState,
} from '@/lib/stream-analytics/state';
import { cn } from '@/lib/class-names';
import { SearchSelect } from './search-select';
import { fieldClass, ghostButton } from './ui';

/** "Data up to" badge, date preset and custom date pickers (page header). */
export function RangeControls({
  meta,
  state,
  range,
  onPreset,
  onCustom,
}: {
  meta: StreamMeta;
  state: StreamPageState;
  range: { from: string; to: string } | null;
  onPreset: (preset: DatePreset) => void;
  onCustom: (from: string, to: string) => void;
}) {
  const min = meta.firstDate ?? undefined;
  const max = meta.lastDate ?? undefined;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {meta.lastDate ? (
        <span className="flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground">
          <i className="h-[7px] w-[7px] rounded-full bg-green-400" aria-hidden />
          Data up to {formatDate(meta.lastDate)}
        </span>
      ) : null}
      <select
        aria-label="Date range"
        className={cn(fieldClass, 'max-w-full')}
        value={state.preset}
        onChange={(event) => onPreset(event.target.value as DatePreset)}
      >
        {DATE_PRESETS.map((preset) => (
          <option key={preset} value={preset}>
            {PRESET_LABELS[preset]}
          </option>
        ))}
      </select>
      {state.preset === 'custom' && range ? (
        <>
          <input
            type="date"
            aria-label="From date"
            className={fieldClass}
            min={min}
            max={max}
            value={range.from}
            onChange={(event) => {
              const from = event.target.value;
              if (from) onCustom(from, range.to < from ? from : range.to);
            }}
          />
          <input
            type="date"
            aria-label="To date"
            className={fieldClass}
            min={min}
            max={max}
            value={range.to}
            onChange={(event) => {
              const to = event.target.value;
              if (to) onCustom(range.from > to ? to : range.from, to);
            }}
          />
        </>
      ) : null}
    </div>
  );
}

const SELECTS: Array<{
  key: Extract<FilterKey, 'language' | 'genre'>;
  label: string;
  all: string;
  options: (meta: StreamMeta) => Array<{ key: string; label: string }>;
}> = [
  { key: 'language', label: 'Language', all: 'All languages', options: (m) => m.options.languages },
  { key: 'genre', label: 'Genre', all: 'All genres', options: (m) => m.options.genres },
];

/**
 * Filters. Release and artist can have thousands of values, so they are
 * server-side search boxes; language and genre are short lists (dropdowns).
 */
export function FiltersBar({
  meta,
  state,
  filters,
  trackLabel,
  onFilter,
  onReset,
  canReset,
}: {
  meta: StreamMeta;
  state: StreamPageState;
  /** API filters for the current page (used to rank search suggestions). */
  filters: FilterParams | null;
  trackLabel?: string;
  onFilter: (key: FilterKey, value: string) => void;
  onReset: () => void;
  canReset: boolean;
}) {
  return (
    <div className="glass-card relative z-20 mb-4 rounded-xl border px-4 py-3.5 hover:border-border hover:bg-card/50 hover:shadow-none">
      <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
        <SearchSelect
          field="release"
          label="Release"
          allLabel="All releases"
          placeholder="Search releases or artists"
          value={state.release}
          filters={filters}
          onChange={(value) => onFilter('release', value)}
        />
        <SearchSelect
          field="artist"
          label="Artist"
          allLabel="All artists"
          placeholder="Search artists"
          value={state.artist}
          filters={filters}
          onChange={(value) => onFilter('artist', value)}
        />
        {SELECTS.map(({ key, label, all, options }) => {
          const list = options(meta);
          const value = state[key];
          const known = !value || list.some((option) => option.key === value);
          return (
            <label key={key} className="grid min-w-0 gap-1 text-xs font-semibold text-zinc-500">
              {label}
              <select
                className={cn(fieldClass, 'w-full min-w-0 truncate')}
                value={value}
                onChange={(event) => onFilter(key, event.target.value)}
              >
                <option value="">{all}</option>
                {!known ? <option value={value}>{value}</option> : null}
                {list.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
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
      {state.isrc ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onFilter('isrc', '')}
            className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-primary/60 bg-primary/15 px-3 py-1 text-xs font-semibold text-violet-200 hover:bg-primary/25"
            aria-label={`Remove track filter ${trackLabel ?? state.isrc}`}
          >
            <span className="truncate">Track: {trackLabel ?? state.isrc}</span>
            <X className="h-3.5 w-3.5 shrink-0" aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  );
}
