'use client';

import { Check, ChevronDown, Loader2, Search, Users } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useFinanceAccounts, type FinanceAccount, type FinanceMeta } from '@/lib/api/finance';
import { formatInr, formatMonth } from '@/lib/royalties/format';
import { monthsBetween, type MonthSpan, type PeriodPreset } from '@/lib/royalties/finance-state';
import { cn } from '@/lib/class-names';
import { fieldClass } from '@/components/analytics/stream/ui';

const PRESETS: Array<{ value: PeriodPreset; label: string }> = [
  { value: 'all', label: 'All time' },
  { value: 'latest', label: 'Latest month' },
  { value: '3', label: 'Last 3 months' },
  { value: '6', label: 'Last 6 months' },
  { value: '12', label: 'Last 12 months' },
  { value: 'custom', label: 'Custom range' },
];

export function FinanceHeader({
  meta,
  preset,
  range,
  onPreset,
  onCustom,
  onAccount,
}: {
  meta: FinanceMeta;
  preset: PeriodPreset;
  range: MonthSpan | null;
  onPreset: (preset: PeriodPreset) => void;
  onCustom: (from: string, to: string) => void;
  onAccount: (userId: string) => void;
}) {
  const months = useMemo(
    () => (meta.firstMonth && meta.lastMonth ? monthsBetween(meta.firstMonth, meta.lastMonth) : []),
    [meta.firstMonth, meta.lastMonth],
  );
  const updated = meta.updatedAt
    ? new Date(meta.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

  const who =
    meta.scope.mode === 'all'
      ? 'Showing every account.'
      : meta.scope.mode === 'user'
        ? `Showing ${meta.scope.fullName ?? 'one account'}${meta.scope.email ? ` (${meta.scope.email})` : ''}.`
        : '';

  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold leading-tight">
          <span className="animated-gradient">Finance</span> &amp; Royalties
        </h1>
        <p className="mt-1 text-muted-foreground">
          {meta.scope.mode === 'own'
            ? 'Your earnings, payments and royalty reports in one place.'
            : 'Royalty earnings, payments and reports.'}{' '}
          {who}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {updated ? (
          <span className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-[13px] text-zinc-400">
            <i className="h-2 w-2 rounded-full bg-green-400" aria-hidden />
            Updated {updated}
          </span>
        ) : null}
        {meta.canViewAll ? <AccountPicker meta={meta} onChange={onAccount} /> : null}
        {meta.hasData ? (
          <>
            <select
              aria-label="Period"
              className={fieldClass}
              value={preset}
              onChange={(event) => onPreset(event.target.value as PeriodPreset)}
            >
              {PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            {preset === 'custom' && range ? (
              <>
                <select
                  aria-label="From month"
                  className={fieldClass}
                  value={range.from}
                  onChange={(event) => onCustom(event.target.value, range.to)}
                >
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {formatMonth(m)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="To month"
                  className={fieldClass}
                  value={range.to}
                  onChange={(event) => onCustom(range.from, event.target.value)}
                >
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {formatMonth(m)}
                    </option>
                  ))}
                </select>
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Choose whose earnings to see (people with VIEW_ALL_ROYALTIES only). */
function AccountPicker({ meta, onChange }: { meta: FinanceMeta; onChange: (userId: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const accounts = useFinanceAccounts(q, open);
  const items = accounts.data?.items ?? [];
  const rows: Array<FinanceAccount | null> = [null, ...items];
  const selected = meta.scope.mode === 'user' ? meta.scope.userId : null;

  useEffect(() => setActive(0), [q, open]);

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
  const pick = (account: FinanceAccount | null) => {
    onChange(account?.userId ?? '');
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

  const label = meta.scope.mode === 'user' ? (meta.scope.fullName ?? 'One account') : 'All accounts';

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Account: ${label}`}
        onClick={() => (open ? close() : setOpen(true))}
        className={cn(fieldClass, 'flex max-w-[16rem] items-center gap-2')}
      >
        <Users className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
        <span className="truncate">{label}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
      </button>
      {open ? (
        <div
          data-lenis-prevent
          className="absolute right-0 top-full z-30 mt-1 w-[20rem] max-w-[90vw] overflow-hidden rounded-lg border border-border bg-zinc-950 shadow-xl shadow-black/40"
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
              aria-label="Search accounts"
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Search name or email"
              maxLength={100}
              className="min-h-10 w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-zinc-500"
            />
            {accounts.isFetching ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-zinc-500" aria-hidden /> : null}
          </div>
          <ul id={listId} role="listbox" aria-label="Accounts" className="max-h-72 overflow-y-auto overscroll-contain py-1">
            {rows.map((account, index) => {
              const isSelected = account ? account.userId === selected : !selected;
              return (
                <li
                  key={account?.userId ?? '__all__'}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(account)}
                  className={cn(
                    'grid cursor-pointer grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 text-sm',
                    index === active && 'bg-zinc-800/70',
                  )}
                >
                  {isSelected ? <Check className="h-4 w-4 text-violet-400" aria-hidden /> : <span />}
                  <span className="min-w-0">
                    <span className="block truncate text-zinc-100">{account ? account.fullName : 'All accounts'}</span>
                    {account?.email ? <span className="block truncate text-xs text-zinc-500">{account.email}</span> : null}
                  </span>
                  {account ? <span className="text-xs tabular-nums text-zinc-500">{formatInr(account.amount)}</span> : null}
                </li>
              );
            })}
          </ul>
          <div className="border-t border-border px-3 py-1.5 text-[11.5px] text-zinc-500">
            {accounts.isPending
              ? 'Loading…'
              : !items.length
                ? q
                  ? `No account matches “${q}”`
                  : 'No accounts with earnings yet'
                : accounts.data && accounts.data.total > items.length
                  ? `Top ${items.length} of ${accounts.data.total} by earnings · type to search`
                  : 'Accounts with earnings'}
          </div>
        </div>
      ) : null}
    </div>
  );
}
