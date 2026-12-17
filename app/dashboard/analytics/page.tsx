"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BarChart3, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import PageLoading from "@/components/dashboard/page-loading";
import { DonutCard } from "@/components/analytics/stream/donut-card";
import { FiltersBar, RangeControls } from "@/components/analytics/stream/filters-bar";
import { KpiCards } from "@/components/analytics/stream/kpi-cards";
import { ReportTable } from "@/components/analytics/stream/report-table";
import { StoreMatrix } from "@/components/analytics/stream/store-matrix";
import { TopReleasesList } from "@/components/analytics/stream/top-releases-list";
import { TopTracksChart } from "@/components/analytics/stream/top-tracks-chart";
import { TrendChart } from "@/components/analytics/stream/trend-chart";
import { downloadBlob, ghostButton } from "@/components/analytics/stream/ui";
import { ZeroTracks } from "@/components/analytics/stream/zero-tracks";
import {
  streamAnalyticsApi,
  useStreamMatrix,
  useStreamMeta,
  useStreamOverview,
  useStreamReport,
  useStreamTrend,
} from "@/lib/api/stream-analytics";
import { getErrorMessage } from "@/lib/get-error-message";
import { isPlanInactiveError } from "@/lib/plan-inactive";
import {
  DEFAULT_STATE,
  FILTER_KEYS,
  hasActiveFilters,
  parseState,
  resolveRange,
  serializeState,
  toApiFilters,
  type FilterKey,
  type StreamPageState,
} from "@/lib/stream-analytics/state";

const MATRIX_START = 12;
const MATRIX_STEP = 15;

function StreamAnalytics() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = useMemo(
    () => parseState(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );

  // Stable updater: reads the latest state from a ref so child effects
  // (e.g. the debounced search) don't restart on every render.
  const stateRef = useRef(state);
  stateRef.current = state;
  const update = useCallback(
    (patch: Partial<StreamPageState>) => {
      const next = { ...stateRef.current, ...patch };
      if (!("page" in patch)) next.page = 1;
      const qs = serializeState(next).toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname],
  );
  const toggle = useCallback(
    (key: FilterKey, value: string) =>
      update({ [key]: stateRef.current[key] === value ? "" : value }),
    [update],
  );

  const [matrixLimit, setMatrixLimit] = useState(MATRIX_START);
  useEffect(() => setMatrixLimit(MATRIX_START), [state.mx]);

  const meta = useStreamMeta();
  const range = useMemo(
    () =>
      meta.data
        ? resolveRange(state.preset, meta.data.firstDate, meta.data.lastDate, {
            from: state.from,
            to: state.to,
          })
        : null,
    [meta.data, state.preset, state.from, state.to],
  );
  const filters = useMemo(() => (range ? toApiFilters(state, range) : null), [state, range]);

  const overview = useStreamOverview(filters);
  const trend = useStreamTrend(filters, state.bucket, state.split);
  const matrix = useStreamMatrix(filters, state.mx, matrixLimit);
  const report = useStreamReport(filters, {
    groupBy: state.group,
    sort: state.sort,
    dir: state.dir,
    page: state.page,
    q: state.q,
  });

  // One toast per failing section; the plan modal already covers PLAN_INACTIVE.
  const firstError = meta.error ?? overview.error ?? trend.error ?? matrix.error ?? report.error;
  useEffect(() => {
    if (firstError && !isPlanInactiveError(firstError)) {
      toast.error(getErrorMessage(firstError, "Failed to load stream analytics"));
    }
  }, [firstError]);

  const stores = overview.data?.breakdowns.dsp.items ?? [];
  const storeKeyByLabel = useMemo(
    () => new Map((meta.data?.options.stores ?? []).map((s) => [s.label, s.key])),
    [meta.data],
  );
  const trackLabel = useMemo(() => {
    if (!state.isrc) return undefined;
    return (
      overview.data?.topTracks.find((t) => t.isrc === state.isrc)?.title ??
      report.data?.rows.find((r) => r.isrc === state.isrc)?.label
    );
  }, [state.isrc, overview.data, report.data]);

  const exportReport = useCallback(async () => {
    if (!filters) return;
    try {
      const { blob, filename } = await streamAnalyticsApi.reportCsv(filters, {
        groupBy: state.group,
        sort: state.sort,
        dir: state.dir,
        q: state.q,
      });
      downloadBlob(blob, filename);
    } catch (error) {
      if (!isPlanInactiveError(error)) toast.error(getErrorMessage(error, "Export failed"));
    }
  }, [filters, state.group, state.sort, state.dir, state.q]);

  if (meta.isPending) return <PageLoading label="Loading stream analytics" />;

  if (meta.isError || !meta.data) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-muted-foreground">We couldn&apos;t load your stream analytics.</p>
        <button type="button" className={ghostButton} onClick={() => meta.refetch()}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Try again
        </button>
      </div>
    );
  }

  const header = (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold leading-tight">
          <span className="animated-gradient">Stream</span> Analytics
        </h1>
        <p className="mt-1 text-muted-foreground">
          Track how your songs stream across stores, releases, languages and genres.
          {meta.data.isAdmin ? " Showing every account." : ""}
        </p>
      </div>
      {meta.data.hasData ? (
        <RangeControls
          meta={meta.data}
          state={state}
          range={range}
          onPreset={(preset) =>
            update(
              preset === "custom" && range
                ? { preset, from: range.from, to: range.to }
                : { preset, from: "", to: "" },
            )
          }
          onCustom={(from, to) => update({ preset: "custom", from, to })}
        />
      ) : null}
    </div>
  );

  if (!meta.data.hasData) {
    return (
      <div className="mx-auto w-full max-w-[1320px]">
        {header}
        <div className="glass-card flex flex-col items-center gap-3 rounded-xl border px-6 py-16 text-center hover:border-border hover:bg-card/50 hover:shadow-none">
          <span className="grid h-12 w-12 place-content-center rounded-xl bg-violet-500/10 text-violet-500">
            <BarChart3 className="h-6 w-6" aria-hidden />
          </span>
          <h2 className="text-lg font-bold">No streams yet</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            Once your releases are live and the stores report plays, your streams will show up here.
            Stream reports are imported every week.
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

      <FiltersBar
        meta={meta.data}
        state={state}
        filters={filters}
        trackLabel={trackLabel}
        onFilter={(key, value) => update({ [key]: value })}
        onReset={() =>
          update({ ...Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])), q: DEFAULT_STATE.q })
        }
        canReset={hasActiveFilters(state) || !!state.q}
      />

      <KpiCards overview={o} />

      <TrendChart
        trend={trend.data}
        stores={stores}
        selectedDsp={state.dsp}
        bucket={state.bucket}
        split={state.split}
        busy={busy(trend)}
        onDsp={(dsp) => update({ dsp })}
        onBucket={(bucket) => update({ bucket })}
        onSplit={(split) => update({ split })}
      />

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <DonutCard
          title="Store Distribution"
          note="Share of streams by store"
          kind="dsp"
          breakdown={o?.breakdowns.dsp}
          selected={state.dsp}
          busy={ob}
          onToggle={(key) => toggle("dsp", key)}
        />
        <TopTracksChart tracks={o?.topTracks} stores={stores} busy={ob} onToggle={(isrc) => toggle("isrc", isrc)} />
      </div>

      <TopReleasesList
        releases={o?.topReleases}
        stores={stores}
        selected={state.release}
        busy={ob}
        onToggle={(id) => toggle("release", id)}
      />

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <DonutCard
          title="Top Languages"
          kind="other"
          breakdown={o?.breakdowns.language}
          selected={state.language}
          busy={ob}
          onToggle={(key) => toggle("language", key)}
        />
        <DonutCard
          title="Top Genres"
          kind="other"
          breakdown={o?.breakdowns.genre}
          selected={state.genre}
          busy={ob}
          onToggle={(key) => toggle("genre", key)}
        />
        <DonutCard
          title="Top Artists"
          kind="other"
          breakdown={o?.breakdowns.artist}
          selected={state.artist}
          busy={ob}
          onToggle={(key) => toggle("artist", key)}
        />
      </div>

      <StoreMatrix
        matrix={matrix.data}
        rows={state.mx}
        busy={busy(matrix)}
        onRows={(mx) => update({ mx })}
        onMore={() => setMatrixLimit((n) => n + MATRIX_STEP)}
      />

      <ReportTable
        report={report.data}
        group={state.group}
        sort={state.sort}
        dir={state.dir}
        q={state.q}
        busy={busy(report)}
        storeKeyByLabel={storeKeyByLabel}
        onGroup={(group) => update({ group, sort: "streams", dir: "desc", q: "" })}
        onSort={(sort, dir) => update({ sort, dir })}
        onSearch={(q) => update({ q })}
        onPage={(page) => update({ page })}
        onExport={exportReport}
      />

      <ZeroTracks zero={o?.zeroTracks} busy={ob} />

      <p className="mt-5 text-[12.5px] text-zinc-500">
        {meta.data.isAdmin
          ? "You are viewing streams for every account."
          : "Only the tracks on your account are included."}{" "}
        Stream reports are imported by Kratolib every week, so the latest days can take a few days to appear.
      </p>
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <StreamAnalytics />
    </Suspense>
  );
}
