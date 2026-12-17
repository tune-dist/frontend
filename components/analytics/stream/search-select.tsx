'use client';

import { Check, ChevronDown, Loader2, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import {
  useStreamOptionLabel,
  useStreamOptions,
  type FilterOption,
  type FilterParams,
  type OptionField,
} from '@/lib/api/stream-analytics';
import { formatNumber } from '@/lib/stream-analytics/state';
import { cn } from '@/lib/class-names';
import { fieldClass } from './ui';

/**
 * Searchable filter for fields that can have thousands of values (releases,
 * artists). Nothing is loaded until it is opened; then it shows the top 20 by
 * streams for the period, and typing searches the user's own catalog on the
 * server (debounced). Keyboard: ↑/↓ to move, Enter to pick, Esc to close.
 */
export function SearchSelect({
  field,
  label,
  allLabel,
  placeholder,
  value,
  filters,
  onChange,
}: {
  field: OptionField;
  label: string;
  allLabel: string;
  placeholder: string;
  value: string;
  /** Current filters (with dates), so suggestions match the rest of the page. */
  filters: FilterParams | null;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  // Debounce typing before hitting the server.
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const options = useStreamOptions(field, filters, q, open);
  const selected = useStreamOptionLabel(field, value);
  const items = options.data?.items ?? [];
  // Row 0 is "All …"; results follow.
  const rows: Array<FilterOption | null> = [null, ...items];

  useEffect(() => setActive(0), [q, open]);

  // Keep the keyboard-highlighted row visible while arrowing through the list.
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, listId]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    setText('');
    setQ('');
  };
  const pick = (option: FilterOption | null) => {
    onChange(option ? option.key : '');
    close();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => Math.min(i + 1, rows.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      pick(rows[active] ?? null);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };

  const shown = value
    ? (selected.data?.label ?? (selected.isPending ? 'Loading…' : 'Not available'))
    : allLabel;

  return (
    <div ref={rootRef} className="relative grid min-w-0 gap-1">
      <span className="text-xs font-semibold text-zinc-500" id={`${listId}-label`}>
        {label}
      </span>
      <div className="relative min-w-0">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby={`${listId}-label ${listId}-value`}
          onClick={() => (open ? close() : setOpen(true))}
          className={cn(fieldClass, 'flex w-full min-w-0 items-center gap-2 pr-9 text-start')}
        >
          <span id={`${listId}-value`} className={cn('truncate', !value && 'text-foreground')}>
            {shown}
          </span>
          <ChevronDown className="absolute right-3 h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
        </button>
        {value && !open ? (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label={`Clear ${label.toLowerCase()} filter`}
            className="absolute right-8 top-1/2 grid h-6 w-6 -translate-y-1/2 place-content-center rounded text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : null}
      </div>

      {open ? (
        // data-lenis-prevent: the app's Lenis smooth scroll otherwise takes the
        // mouse wheel and scrolls the page instead of this list.
        <div
          data-lenis-prevent
          className="absolute left-0 right-0 top-full z-30 mt-1 min-w-[16rem] overflow-hidden rounded-lg border border-border bg-zinc-950 shadow-xl shadow-black/40"
        >
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden />
            <input
              ref={inputRef}
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={`${listId}-${active}`}
              aria-autocomplete="list"
              aria-label={`Search ${label.toLowerCase()}`}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder={placeholder}
              maxLength={100}
              className="min-h-10 w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-zinc-500"
            />
            {options.isFetching ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-zinc-500" aria-hidden /> : null}
          </div>
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            className="max-h-72 overflow-y-auto overscroll-contain py-1"
          >
            {rows.map((option, index) => {
              const isSelected = option ? option.key === value : !value;
              return (
                <li
                  key={option?.key ?? '__all__'}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(option)}
                  className={cn(
                    'grid cursor-pointer grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 text-sm',
                    index === active && 'bg-zinc-800/70',
                  )}
                >
                  {isSelected ? <Check className="h-4 w-4 text-violet-400" aria-hidden /> : <span />}
                  <span className="min-w-0">
                    <span className="block truncate text-zinc-100">{option ? option.label : allLabel}</span>
                    {option ? <span className="block truncate text-xs text-zinc-500">{option.sub}</span> : null}
                  </span>
                  {option ? (
                    <span className="text-xs tabular-nums text-zinc-500">{formatNumber(option.streams)}</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <div className="border-t border-border px-3 py-1.5 text-[11.5px] text-zinc-500">
            {options.isPending
              ? 'Loading…'
              : !items.length
                ? q
                  ? `No ${label.toLowerCase()} matches “${q}”`
                  : 'Nothing to show for these filters'
                : options.data && options.data.total > items.length
                  ? `Showing top ${items.length} of ${formatNumber(options.data.total)} · type to search`
                  : q
                    ? `${items.length} match${items.length === 1 ? '' : 'es'}`
                    : 'Sorted by streams in this period'}
          </div>
        </div>
      ) : null}
    </div>
  );
}
