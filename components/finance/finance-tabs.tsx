'use client';

import { Download, Loader2, Users, Wallet } from 'lucide-react';
import { useId, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { financeApi, useFinanceReport, type FinanceMeta, type FinanceParams } from '@/lib/api/finance';
import { getErrorMessage } from '@/lib/get-error-message';
import { formatCount, formatInr, formatMonth, formatPeriod } from '@/lib/royalties/format';
import { FINANCE_TABS, monthsBetween, type FinanceTab } from '@/lib/royalties/finance-state';
import { cn } from '@/lib/class-names';
import { PaymentsPanel } from './payments-panel';
import { downloadBlob, EmptyNote, fieldClass, ghostButton, Skeleton } from '@/components/analytics/stream/ui';

const TAB_LABELS: Record<FinanceTab, string> = {
  payments: 'Payments & operations',
  reports: 'Financial reports',
  split: 'Split',
};

export function FinanceTabs({
  meta,
  userId,
  tab,
  onTab,
}: {
  meta: FinanceMeta;
  userId: string;
  tab: FinanceTab;
  onTab: (tab: FinanceTab) => void;
}) {
  const id = useId();

  // Arrow keys move between tabs (WAI-ARIA tabs pattern).
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = FINANCE_TABS.indexOf(tab);
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = FINANCE_TABS[(index + step + FINANCE_TABS.length) % FINANCE_TABS.length];
    onTab(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  };

  return (
    <section className="glass-card mb-4 rounded-xl border p-5 hover:border-border hover:bg-card/50 hover:shadow-none">
      <div role="tablist" aria-label="Finance" className="mb-4 flex gap-1 overflow-x-auto border-b border-border" onKeyDown={onKeyDown}>
        {FINANCE_TABS.map((t) => (
          <button
            key={t}
            id={`${id}-tab-${t}`}
            role="tab"
            type="button"
            aria-selected={tab === t}
            aria-controls={`${id}-panel-${t}`}
            tabIndex={tab === t ? 0 : -1}
            onClick={() => onTab(t)}
            className={cn(
              '-mb-px whitespace-nowrap border-b-2 border-transparent px-3.5 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground',
              'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500',
              tab === t && 'border-primary text-foreground',
            )}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel-${tab}`} aria-labelledby={`${id}-tab-${tab}`}>
        {tab === 'payments' ? (
          meta.scope.mode === 'own' ? (
            <PaymentsPanel />
          ) : (
            <Placeholder icon={<Wallet className="h-5 w-5" aria-hidden />}>
              Artists’ payment requests are handled on the Payout Requests page.
            </Placeholder>
          )
        ) : tab === 'reports' ? (
          <ReportsTab meta={meta} userId={userId} />
        ) : (
          <Placeholder icon={<Users className="h-5 w-5" aria-hidden />}>
            Splits are coming soon: share a release’s earnings with collaborators by percentage, and their share is
            paid to them.
          </Placeholder>
        )}
      </div>
    </section>
  );
}

function Placeholder({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center text-sm text-zinc-400">
      <span className="grid h-10 w-10 place-content-center rounded-xl bg-violet-500/10 text-violet-400">{icon}</span>
      <p className="max-w-md">{children}</p>
    </div>
  );
}

/** Month-by-month statement for a range (and release), with the full line-by-line CSV. */
function ReportsTab({ meta, userId }: { meta: FinanceMeta; userId: string }) {
  const months = useMemo(
    () => (meta.firstMonth && meta.lastMonth ? monthsBetween(meta.firstMonth, meta.lastMonth) : []),
    [meta.firstMonth, meta.lastMonth],
  );
  const [draft, setDraft] = useState({ from: meta.firstMonth ?? '', to: meta.lastMonth ?? '', release: '' });
  const [applied, setApplied] = useState(draft);
  const [downloading, setDownloading] = useState(false);

  const swapped = applied.from > applied.to;
  const params: FinanceParams | null = applied.from
    ? {
        userId: userId || undefined,
        from: swapped ? applied.to : applied.from,
        to: swapped ? applied.from : applied.to,
        release: applied.release || undefined,
      }
    : null;
  const report = useFinanceReport(params, {
    groupBy: 'month',
    sort: 'label',
    dir: 'asc',
    page: 1,
    q: '',
    limit: 100,
  });
  const releaseName = meta.options.releases.find((r) => r.key === applied.release)?.label;

  const download = async () => {
    if (!params) return;
    setDownloading(true);
    try {
      const { blob, filename } = await financeApi.statementCsv(params);
      downloadBlob(blob, filename);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Download failed'));
    } finally {
      setDownloading(false);
    }
  };

  const rows = report.data?.rows ?? [];
  const totalUnits = rows.reduce((s, r) => s + r.units, 0);

  return (
    <div>
      <form
        className="mb-4 flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setApplied(draft);
        }}
      >
        <MonthSelect label="From" value={draft.from} months={months} onChange={(from) => setDraft({ ...draft, from })} />
        <MonthSelect label="To" value={draft.to} months={months} onChange={(to) => setDraft({ ...draft, to })} />
        <label className="grid min-w-0 gap-1 text-xs font-semibold text-zinc-500">
          Release
          <select
            className={cn(fieldClass, 'w-60 max-w-full')}
            value={draft.release}
            onChange={(event) => setDraft({ ...draft, release: event.target.value })}
          >
            <option value="">All releases</option>
            {meta.options.releases.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="min-h-10 rounded-lg bg-primary px-4 text-sm font-bold text-white hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500"
        >
          Generate report
        </button>
      </form>

      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold">
            {releaseName ?? 'All releases'}
            {params ? ` · ${formatPeriod(params.from!, params.to!)}` : ''}
          </h3>
          <p className="text-[13px] text-zinc-500">
            {swapped ? '“From” was after “To”, so the months were swapped.' : 'Earnings by royalty month'}
          </p>
        </div>
        <button type="button" className={ghostButton} onClick={download} disabled={downloading || !rows.length}>
          {downloading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
          Download report (CSV)
        </button>
      </div>

      {!report.data ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="overflow-x-auto rounded-[10px] border border-border">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="bg-zinc-900/50 text-xs font-bold text-zinc-500">
                <th className="border-b border-border px-2.5 py-2.5 text-start">Royalty month</th>
                <th className="border-b border-border px-2.5 py-2.5 text-end">Streams</th>
                <th className="border-b border-border px-2.5 py-2.5 text-end">Earnings</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <td className="border-b border-border px-2.5 py-2.5 font-semibold">{formatMonth(row.key)}</td>
                  <td className="border-b border-border px-2.5 py-2.5 text-end tabular-nums">{formatCount(row.units)}</td>
                  <td className="border-b border-border px-2.5 py-2.5 text-end font-semibold tabular-nums">
                    {formatInr(row.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length ? (
              <tfoot>
                <tr className="font-bold">
                  <td className="px-2.5 py-2.5">Total</td>
                  <td className="px-2.5 py-2.5 text-end tabular-nums">{formatCount(totalUnits)}</td>
                  <td className="px-2.5 py-2.5 text-end tabular-nums text-green-400">{formatInr(report.data.total)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
          {!rows.length ? <EmptyNote>No earnings in these months.</EmptyNote> : null}
        </div>
      )}
      <p className="mt-3 text-[12.5px] text-zinc-500">
        Royalty month is when your music was played, not when you were paid. Stores send their reports 2–3 months
        late, so recent months can still grow. The CSV has every line: song, store, month and ISRC.
      </p>
    </div>
  );
}

function MonthSelect({
  label,
  value,
  months,
  onChange,
}: {
  label: string;
  value: string;
  months: string[];
  onChange: (month: string) => void;
}) {
  return (
    <label className="grid gap-1 text-xs font-semibold text-zinc-500">
      {label}
      <select className={cn(fieldClass, 'w-36')} value={value} onChange={(event) => onChange(event.target.value)}>
        {months.map((m) => (
          <option key={m} value={m}>
            {formatMonth(m)}
          </option>
        ))}
      </select>
    </label>
  );
}
