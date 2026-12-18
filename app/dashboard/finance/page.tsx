'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { IndianRupee, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import PageLoading from '@/components/dashboard/page-loading';
import { downloadBlob, ghostButton } from '@/components/analytics/stream/ui';
import { EarningsTable } from '@/components/finance/earnings-table';
import { EarningsDonut, EarningsTrend, TopEarningTracks } from '@/components/finance/finance-charts';
import { FinanceFilters, FinanceKpis } from '@/components/finance/finance-filters';
import { FinanceHeader } from '@/components/finance/finance-header';
import { FinanceHero } from '@/components/finance/finance-hero';
import { FinanceTabs } from '@/components/finance/finance-tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useUI } from '@/contexts/UIContext';
import {
  financeApi,
  useFinanceMeta,
  useFinanceOverview,
  useFinanceReport,
  useFinanceTrend,
} from '@/lib/api/finance';
import { getErrorMessage } from '@/lib/get-error-message';
import { canViewRoyalties } from '@/lib/permissions';
import {
  DEFAULT_STATE,
  FILTER_KEYS,
  hasActiveFilters,
  parseState,
  resolveRange,
  serializeState,
  toParams,
  type FinanceFilterKey,
  type FinancePageState,
} from '@/lib/royalties/finance-state';

function Finance() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { openUpgradeModal } = useUI();
  const state = useMemo(() => parseState(new URLSearchParams(searchParams.toString())), [searchParams]);

  // Stable updater (reads the latest state from a ref) so child effects don't restart.
  const stateRef = useRef(state);
  stateRef.current = state;
  const update = useCallback(
    (patch: Partial<FinancePageState>) => {
      const next = { ...stateRef.current, ...patch };
      if (!('page' in patch)) next.page = 1;
      const qs = serializeState(next).toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname],
  );
  const toggle = useCallback(
    (key: FinanceFilterKey, value: string) => update({ [key]: stateRef.current[key] === value ? '' : value }),
    [update],
  );
  const clearFilters = useMemo(
    () => Object.fromEntries(FILTER_KEYS.map((k) => [k, ''])) as Record<FinanceFilterKey, string>,
    [],
  );

  const meta = useFinanceMeta(state.user);
  const range = useMemo(
    () =>
      meta.data
        ? resolveRange(state.preset, meta.data.firstMonth, meta.data.lastMonth, { from: state.from, to: state.to })
        : null,
    [meta.data, state.preset, state.from, state.to],
  );
  const params = useMemo(() => (range ? toParams(state, range) : null), [state, range]);

  const overview = useFinanceOverview(params);
  const trend = useFinanceTrend(params, state.split);
  const report = useFinanceReport(params, {
    groupBy: state.group,
    sort: state.sort,
    dir: state.dir,
    page: state.page,
    q: state.q,
  });

  const firstError = meta.error ?? overview.error ?? trend.error ?? report.error;
  useEffect(() => {
    if (firstError) toast.error(getErrorMessage(firstError, 'Failed to load your earnings'));
  }, [firstError]);

  const storeKeyByLabel = useMemo(
    () => new Map((meta.data?.options.stores ?? []).map((s) => [s.label, s.key])),
    [meta.data],
  );

  const exportReport = useCallback(async () => {
    if (!params) return;
    try {
      const { blob, filename } = await financeApi.reportCsv(params, {
        groupBy: state.group,
        sort: state.sort,
        dir: state.dir,
        q: state.q,
      });
      downloadBlob(blob, filename);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Export failed'));
    }
  }, [params, state.group, state.sort, state.dir, state.q]);

  const pickTrack = useCallback((isrc: string) => update({ group: 'track', q: isrc }), [update]);

  if (meta.isPending) return <PageLoading label="Loading your earnings" />;

  if (meta.isError || !meta.data) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-muted-foreground">We couldn&apos;t load your earnings.</p>
        <button type="button" className={ghostButton} onClick={() => meta.refetch()}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Try again
        </button>
      </div>
    );
  }

  const header = (
    <FinanceHeader
      meta={meta.data}
      preset={state.preset}
      range={range}
      onPreset={(preset) =>
        update(preset === 'custom' && range ? { preset, from: range.from, to: range.to } : { preset, from: '', to: '' })
      }
      onCustom={(from, to) => update({ preset: 'custom', from, to })}
      // A different account has different releases/labels: start clean.
      onAccount={(user) => update({ ...DEFAULT_STATE, user })}
    />
  );

  if (!meta.data.hasData) {
    return (
      <div className="mx-auto w-full max-w-[1320px]">
        {header}
        <div className="glass-card flex flex-col items-center gap-3 rounded-xl border px-6 py-16 text-center hover:border-border hover:bg-card/50 hover:shadow-none">
          <span className="grid h-12 w-12 place-content-center rounded-xl bg-violet-500/10 text-violet-500">
            <IndianRupee className="h-6 w-6" aria-hidden />
          </span>
          <h2 className="text-lg font-bold">No royalties yet</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            {meta.data.scope.mode === 'own'
              ? 'When stores pay for plays of your releases, your earnings show up here. Royalty reports are added every month, usually 2–3 months after the plays.'
              : 'No royalty earnings for this view yet.'}
          </p>
        </div>
      </div>
    );
  }

  const busy = (q: { isFetching: boolean; isPlaceholderData: boolean }) => q.isFetching && q.isPlaceholderData;
  const o = overview.data;
  const ob = busy(overview);

  return (
    <div className="mx-auto w-full max-w-[1320px] pb-8">
      {header}

      <FinanceHero meta={meta.data} overview={o} onUpgrade={openUpgradeModal} />

      <FinanceTabs
        key={state.user || 'own'}
        meta={meta.data}
        userId={state.user}
        tab={state.tab}
        onTab={(tab) => update({ tab, page: state.page })}
      />

      <FinanceFilters
        meta={meta.data}
        values={{ store: state.store, release: state.release, artist: state.artist, label: state.label }}
        canReset={hasActiveFilters(state) || !!state.q}
        onChange={(key, value) => update({ [key]: value })}
        onReset={() => update({ ...clearFilters, q: '' })}
      />

      <FinanceKpis overview={o} />

      <EarningsTrend trend={trend.data} split={state.split} busy={busy(trend)} onSplit={(split) => update({ split })} />

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <EarningsDonut
          title="Store Earnings"
          note="Share of earnings by store"
          kind="dsp"
          breakdown={o?.breakdowns?.store}
          selected={state.store}
          busy={ob}
          onToggle={(key) => toggle('store', key)}
        />
        <TopEarningTracks tracks={o?.topTracks} stores={o?.stores ?? []} busy={ob} onPick={pickTrack} />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <EarningsDonut
          title="Top Releases"
          kind="other"
          breakdown={o?.breakdowns?.release}
          selected={state.release}
          busy={ob}
          onToggle={(key) => toggle('release', key)}
        />
        <EarningsDonut
          title="Top Artists"
          kind="other"
          breakdown={o?.breakdowns?.artist}
          selected={state.artist}
          busy={ob}
          onToggle={(key) => toggle('artist', key)}
        />
        <EarningsDonut
          title="Top Labels"
          kind="other"
          breakdown={o?.breakdowns?.label}
          selected={state.label}
          busy={ob}
          onToggle={(key) => toggle('label', key)}
        />
      </div>

      <EarningsTable
        report={report.data}
        group={state.group}
        sort={state.sort}
        dir={state.dir}
        q={state.q}
        busy={busy(report)}
        storeKeyByLabel={storeKeyByLabel}
        onGroup={(group) =>
          update({ group, sort: group === 'month' ? 'label' : 'amount', dir: group === 'month' ? 'asc' : 'desc', q: '' })
        }
        onSort={(sort, dir) => update({ sort, dir })}
        onSearch={(q) => update({ q })}
        onPage={(page) => update({ page })}
        onExport={exportReport}
      />

      <p className="mt-5 text-[12.5px] text-zinc-500">
        {meta.data.scope.mode === 'all'
          ? 'You are viewing earnings for every account.'
          : meta.data.scope.mode === 'user'
            ? 'You are viewing one account’s earnings.'
            : 'Only the tracks on your account are included.'}{' '}
        Amounts are in INR; very small amounts show as &lt;₹0.01. Royalty month is when the music was played; stores
        report 2–3 months later.
      </p>
    </div>
  );
}

export default function FinancePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const allowed = !!user && canViewRoyalties(user);

  useEffect(() => {
    if (!loading && user && !allowed) router.push('/dashboard');
  }, [loading, user, allowed, router]);

  if (loading || !allowed) return <PageLoading />;

  return (
    <Suspense fallback={<PageLoading />}>
      <Finance />
    </Suspense>
  );
}
