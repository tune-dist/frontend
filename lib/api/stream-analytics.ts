'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import apiClient from '../api-client';
import { useAuth } from '@/contexts/AuthContext';
import { QUERY_GC_TIME_MS } from '../query-config';
import type {
  MatrixRows,
  ReportGroup,
  ReportSort,
  SortDir,
  TrendBucket,
  TrendSplit,
} from '../stream-analytics/state';

/**
 * Client for GET /analytics/streams/*. Every response is already scoped to
 * the signed-in user on the server (super admins see everything).
 */

export interface KeyLabel {
  key: string;
  label: string;
}

export interface StreamMeta {
  hasData: boolean;
  isAdmin: boolean;
  firstDate: string | null;
  lastDate: string | null;
  dataDates: string[];
  /** Short lists only; releases and artists are searched via /options. */
  options: {
    languages: KeyLabel[];
    genres: KeyLabel[];
    stores: KeyLabel[];
  };
}

export interface ShareItem extends KeyLabel {
  streams: number;
  share: number;
}

export interface Breakdown {
  total: number;
  items: ShareItem[];
  others: number;
}

export interface ResolvedRange {
  from: string;
  to: string;
  days: number;
  previousFrom: string;
  previousTo: string;
  hasPrevious: boolean;
}

export interface StreamOverview {
  hasData: boolean;
  range: ResolvedRange | null;
  summary: {
    total: number;
    previous: number;
    hasPrevious: boolean;
    days: number;
    dailyAverage: number;
    tracksStreamed: number;
    catalogTracks: number;
    topStore: ShareItem | null;
  };
  breakdowns: Record<'dsp' | 'language' | 'genre' | 'artist', Breakdown>;
  topTracks: Array<{
    isrc: string;
    title: string;
    releaseTitle: string;
    artist: string;
    streams: number;
    byStore: Record<string, number>;
  }>;
  topReleases: {
    total: number;
    items: Array<{
      releaseId: string;
      title: string;
      artist: string;
      trackCount: number;
      streams: number;
      share: number;
      byStore: Record<string, number>;
    }>;
  };
  zeroTracks: { total: number; items: Array<{ isrc: string; title: string; releaseTitle: string }> };
}

export interface StreamTrend {
  range: ResolvedRange | null;
  bucket: TrendBucket;
  split: TrendSplit;
  buckets: string[];
  datasets: Array<KeyLabel & { data: number[] }>;
  missingDays: number;
  total: number;
}

export interface StreamMatrix {
  stores: KeyLabel[];
  rows: Array<KeyLabel & { sub?: string; byStore: Record<string, number>; total: number }>;
  totalRows: number;
}

export interface ReportRow extends KeyLabel {
  release?: string;
  artist?: string;
  isrc?: string;
  tracks?: number;
  topStore?: string;
  activeDays: number;
  streams: number;
  share: number;
  previous: number;
}

export interface StreamReport {
  groupBy: ReportGroup;
  hasPrevious: boolean;
  total: number;
  totalRows: number;
  page: number;
  pages: number;
  pageSize: number;
  rows: ReportRow[];
}

export type FilterParams = Record<string, string>;

export type OptionField = 'release' | 'artist';

export interface FilterOption extends KeyLabel {
  sub: string;
  streams: number;
}

export interface FilterOptions {
  field: OptionField;
  items: FilterOption[];
  total: number;
  selected: FilterOption | null;
}

export interface ReportParams {
  groupBy: ReportGroup;
  sort: ReportSort;
  dir: SortDir;
  page: number;
  q?: string;
}

const BASE = '/analytics/streams';

export const streamAnalyticsApi = {
  meta: async () => (await apiClient.get<StreamMeta>(`${BASE}/meta`)).data,

  /** Search the user's own releases or artists (top by streams when q is empty). */
  options: async (
    field: OptionField,
    filters: FilterParams,
    params: { q?: string; selected?: string; limit?: number },
  ) =>
    (
      await apiClient.get<FilterOptions>(`${BASE}/options`, {
        params: {
          ...filters,
          field,
          q: params.q || undefined,
          selected: params.selected || undefined,
          limit: params.limit,
        },
      })
    ).data,

  overview: async (filters: FilterParams) =>
    (await apiClient.get<StreamOverview>(`${BASE}/overview`, { params: filters })).data,

  trend: async (filters: FilterParams, bucket: TrendBucket, split: TrendSplit) =>
    (await apiClient.get<StreamTrend>(`${BASE}/trend`, { params: { ...filters, bucket, split } })).data,

  matrix: async (filters: FilterParams, rows: MatrixRows, limit: number) =>
    (await apiClient.get<StreamMatrix>(`${BASE}/matrix`, { params: { ...filters, rows, limit } })).data,

  report: async (filters: FilterParams, report: ReportParams) =>
    (
      await apiClient.get<StreamReport>(`${BASE}/report`, {
        params: { ...filters, ...report, q: report.q || undefined },
      })
    ).data,

  /** Every row of the report as a CSV file. */
  reportCsv: async (filters: FilterParams, report: Omit<ReportParams, 'page'>) => {
    const response = await apiClient.get<Blob>(`${BASE}/report.csv`, {
      params: { ...filters, ...report, q: report.q || undefined },
      responseType: 'blob',
    });
    const disposition = String(response.headers['content-disposition'] ?? '');
    const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'stream-report.csv';
    return { blob: response.data, filename };
  },
};

export const streamAnalyticsKeys = {
  all: (userId: string) => ['stream-analytics', userId] as const,
  meta: (userId: string) => ['stream-analytics', userId, 'meta'] as const,
  options: (userId: string, field: OptionField, f: FilterParams, q: string) =>
    ['stream-analytics', userId, 'options', field, f, q] as const,
  optionLabel: (userId: string, field: OptionField, key: string) =>
    ['stream-analytics', userId, 'option-label', field, key] as const,
  overview: (userId: string, f: FilterParams) => ['stream-analytics', userId, 'overview', f] as const,
  trend: (userId: string, f: FilterParams, bucket: TrendBucket, split: TrendSplit) =>
    ['stream-analytics', userId, 'trend', f, bucket, split] as const,
  matrix: (userId: string, f: FilterParams, rows: MatrixRows, limit: number) =>
    ['stream-analytics', userId, 'matrix', f, rows, limit] as const,
  report: (userId: string, f: FilterParams, r: ReportParams) =>
    ['stream-analytics', userId, 'report', f, r] as const,
};

const STALE_MS = 2 * 60 * 1000;

function useUserId() {
  const { user } = useAuth();
  return user?._id ?? '';
}

export function useStreamMeta() {
  const userId = useUserId();
  return useQuery({
    queryKey: streamAnalyticsKeys.meta(userId),
    queryFn: streamAnalyticsApi.meta,
    enabled: !!userId,
    staleTime: STALE_MS,
    gcTime: QUERY_GC_TIME_MS,
  });
}

/** `filters` is null until the date range is known (meta loaded). */
export function useStreamOverview(filters: FilterParams | null) {
  const userId = useUserId();
  return useQuery({
    queryKey: streamAnalyticsKeys.overview(userId, filters ?? {}),
    queryFn: () => streamAnalyticsApi.overview(filters!),
    enabled: !!userId && !!filters,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
}

export function useStreamTrend(filters: FilterParams | null, bucket: TrendBucket, split: TrendSplit) {
  const userId = useUserId();
  return useQuery({
    queryKey: streamAnalyticsKeys.trend(userId, filters ?? {}, bucket, split),
    queryFn: () => streamAnalyticsApi.trend(filters!, bucket, split),
    enabled: !!userId && !!filters,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
}

export function useStreamMatrix(filters: FilterParams | null, rows: MatrixRows, limit: number) {
  const userId = useUserId();
  return useQuery({
    queryKey: streamAnalyticsKeys.matrix(userId, filters ?? {}, rows, limit),
    queryFn: () => streamAnalyticsApi.matrix(filters!, rows, limit),
    enabled: !!userId && !!filters,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
}

export function useStreamReport(filters: FilterParams | null, report: ReportParams) {
  const userId = useUserId();
  return useQuery({
    queryKey: streamAnalyticsKeys.report(userId, filters ?? {}, report),
    queryFn: () => streamAnalyticsApi.report(filters!, report),
    enabled: !!userId && !!filters,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
}

/** Search results for a filter box; only runs while the box is open. */
export function useStreamOptions(field: OptionField, filters: FilterParams | null, q: string, open: boolean) {
  const userId = useUserId();
  return useQuery({
    queryKey: streamAnalyticsKeys.options(userId, field, filters ?? {}, q),
    queryFn: () => streamAnalyticsApi.options(field, filters!, { q, limit: 20 }),
    enabled: !!userId && !!filters && open,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
}

/** Display name of the selected release/artist (null if not the user's). */
export function useStreamOptionLabel(field: OptionField, key: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: streamAnalyticsKeys.optionLabel(userId, field, key),
    queryFn: async () => (await streamAnalyticsApi.options(field, {}, { selected: key, limit: 1 })).selected,
    enabled: !!userId && !!key,
    staleTime: 10 * 60 * 1000,
  });
}
