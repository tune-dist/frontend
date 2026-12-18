'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import apiClient from '../api-client';
import { QUERY_GC_TIME_MS } from '../query-config';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Client for /finance: royalty earnings from published statements.
 * Amounts are rupees (up to six decimals); months are "YYYY-MM" royalty months.
 */

export type FinanceDimension = 'store' | 'release' | 'artist' | 'label';
export type FinanceTrendSplit = 'none' | 'store' | 'release' | 'label';
export type FinanceReportGroup = 'track' | 'release' | 'artist' | 'label' | 'store' | 'month';
export type FinanceReportSort =
  | 'amount'
  | 'share'
  | 'change'
  | 'units'
  | 'label'
  | 'release'
  | 'artist'
  | 'isrc'
  | 'tracks'
  | 'topStore';
export type SortDir = 'asc' | 'desc';

export interface KeyLabel {
  key: string;
  label: string;
}

export interface ShareItem extends KeyLabel {
  amount: number;
  share: number;
}

export interface FinanceMonthRange {
  from: string;
  to: string;
  months: number;
  previousFrom: string;
  previousTo: string;
  hasPrevious: boolean;
}

export interface FinanceMeta {
  hasData: boolean;
  scope: {
    mode: 'own' | 'user' | 'all';
    userId: string | null;
    fullName: string | null;
    email: string | null;
  };
  canViewAll: boolean;
  months: string[];
  firstMonth: string | null;
  lastMonth: string | null;
  updatedAt: string | null;
  /** Null when viewing every account. */
  account: {
    planKey: string | null;
    planTitle: string | null;
    keepPercent: number | null;
    canWithdraw: boolean;
  } | null;
  options: Record<'stores' | 'releases' | 'artists' | 'labels', KeyLabel[]>;
}

export interface FinanceBreakdown {
  total: number;
  items: ShareItem[];
  others: number;
}

export interface FinanceSummary {
  amount: number;
  previous: number | null;
  change: number | null;
  units: number;
  tracks: number;
  topStore: ShareItem | null;
  topRelease: ShareItem | null;
  topArtist: ShareItem | null;
}

export interface FinanceTopTrack {
  isrc: string;
  title: string;
  release: string;
  artist: string;
  amount: number;
  byStore: Record<string, number>;
}

export interface FinanceOverview {
  hasData: boolean;
  range: FinanceMonthRange | null;
  allTime: {
    amount: number;
    since: string | null;
    lastMonth: { month: string; amount: number } | null;
    releasesEarning: number;
    topStore: KeyLabel | null;
    /** Earned − requested − paid. */
    balance: number;
    /** Held by a payment request that is waiting. */
    pending: number;
    paidOut: number;
  };
  summary: FinanceSummary | null;
  breakdowns: Record<FinanceDimension, FinanceBreakdown> | null;
  topTracks: FinanceTopTrack[];
  stores: KeyLabel[];
}

export interface FinanceTrend {
  range: FinanceMonthRange | null;
  split: FinanceTrendSplit;
  months: string[];
  datasets: Array<KeyLabel & { data: number[] }>;
}

export interface FinanceReportRow extends KeyLabel {
  release?: string;
  artist?: string;
  isrc?: string;
  tracks: number;
  topStore?: string;
  units: number;
  amount: number;
  share: number;
  previous: number;
}

export interface FinanceReport {
  groupBy: FinanceReportGroup;
  hasPrevious: boolean;
  total: number;
  totalRows: number;
  page: number;
  pages: number;
  pageSize: number;
  rows: FinanceReportRow[];
}

export interface FinanceAccount {
  userId: string;
  fullName: string;
  email: string;
  amount: number;
}

/** Whose earnings, the month range and the filters: shared by every request. */
export interface FinanceParams {
  userId?: string;
  from?: string;
  to?: string;
  store?: string;
  release?: string;
  artist?: string;
  label?: string;
}

export interface FinanceReportParams {
  groupBy: FinanceReportGroup;
  sort: FinanceReportSort;
  dir: SortDir;
  page: number;
  q: string;
  /** Rows per page, 1–100 (default 20). */
  limit?: number;
}

// ── payment requests ──

export type PayoutStatus = 'requested' | 'paid' | 'rejected';
/** Why a payment can't be requested right now (null: it can). */
export type PayoutBlock = 'not_configured' | 'free_plan' | 'no_account' | 'open_request' | 'below_minimum';

export interface PayoutAccount {
  holderName: string;
  bankName: string;
  ifsc: string;
  last4: string;
  panLast4: string | null;
  /** False for accounts saved before PAN was required: the form asks again. */
  complete: boolean;
  updatedAt: string | null;
}

export interface PayoutRequest {
  id: string;
  reference: string;
  status: PayoutStatus;
  amount: number;
  holderName: string;
  bankName: string;
  ifsc: string;
  last4: string;
  panLast4: string | null;
  requestedAt: string | null;
  decidedAt: string | null;
  utr: string | null;
  paidOn: string | null;
  rejectReason: string | null;
}

export interface MyPayouts {
  minimum: number;
  earned: number;
  pending: number;
  paid: number;
  balance: number;
  canWithdraw: boolean;
  canRequest: boolean;
  block: PayoutBlock | null;
  account: PayoutAccount | null;
  openRequest: PayoutRequest | null;
  history: PayoutRequest[];
}

export interface PayoutAccountInput {
  holderName: string;
  bankName: string;
  accountNumber: string;
  ifsc: string;
  pan: string;
}

const BASE = '/finance';

/** Drop empty values so URLs (and cache keys) stay short and stable. */
function clean<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ) as Partial<T>;
}

async function downloadCsv(path: string, params: object, fallbackName: string) {
  const response = await apiClient.get<Blob>(`${BASE}/${path}`, {
    params: clean(params),
    responseType: 'blob',
  });
  const disposition = String(response.headers['content-disposition'] ?? '');
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName;
  return { blob: response.data, filename };
}

export const financeApi = {
  meta: async (userId?: string) =>
    (await apiClient.get<FinanceMeta>(`${BASE}/meta`, { params: clean({ userId }) })).data,

  overview: async (params: FinanceParams) =>
    (await apiClient.get<FinanceOverview>(`${BASE}/overview`, { params: clean(params) })).data,

  trend: async (params: FinanceParams, split: FinanceTrendSplit) =>
    (await apiClient.get<FinanceTrend>(`${BASE}/trend`, { params: clean({ ...params, split }) }))
      .data,

  report: async (params: FinanceParams, report: FinanceReportParams) =>
    (
      await apiClient.get<FinanceReport>(`${BASE}/report`, {
        params: clean({ ...params, ...report, q: report.q.trim() }),
      })
    ).data,

  reportCsv: (params: FinanceParams, report: Omit<FinanceReportParams, 'page'>) =>
    downloadCsv('report.csv', { ...params, ...report, q: report.q.trim() }, 'earnings.csv'),

  statementCsv: (params: FinanceParams) =>
    downloadCsv('statement.csv', params, 'royalty-statement.csv'),

  myPayouts: async () => (await apiClient.get<MyPayouts>(`${BASE}/payouts`)).data,

  saveAccount: async (input: PayoutAccountInput) =>
    (await apiClient.put<PayoutAccount>(`${BASE}/payouts/account`, input)).data,

  requestPayout: async () => (await apiClient.post<PayoutRequest>(`${BASE}/payouts`)).data,

  accounts: async (q: string, limit = 20) =>
    (
      await apiClient.get<{ total: number; items: FinanceAccount[] }>(`${BASE}/accounts`, {
        params: clean({ q: q.trim(), limit }),
      })
    ).data,
};

export const financeKeys = {
  all: (viewer: string) => ['finance', viewer] as const,
  meta: (viewer: string, userId: string) => ['finance', viewer, 'meta', userId] as const,
  overview: (viewer: string, p: FinanceParams) => ['finance', viewer, 'overview', clean(p)] as const,
  trend: (viewer: string, p: FinanceParams, split: FinanceTrendSplit) =>
    ['finance', viewer, 'trend', clean(p), split] as const,
  report: (viewer: string, p: FinanceParams, r: FinanceReportParams) =>
    ['finance', viewer, 'report', clean(p), r] as const,
  accounts: (viewer: string, q: string) => ['finance', viewer, 'accounts', q] as const,
  payouts: (viewer: string) => ['finance', viewer, 'payouts'] as const,
};

const STALE_MS = 2 * 60 * 1000;

function useViewerId() {
  const { user } = useAuth();
  return user?._id ?? '';
}

export function useFinanceMeta(userId: string) {
  const viewer = useViewerId();
  return useQuery({
    queryKey: financeKeys.meta(viewer, userId),
    queryFn: () => financeApi.meta(userId || undefined),
    enabled: !!viewer,
    staleTime: STALE_MS,
    gcTime: QUERY_GC_TIME_MS,
  });
}

/** `params` is null until meta has loaded and the month range is known. */
export function useFinanceOverview(params: FinanceParams | null) {
  const viewer = useViewerId();
  return useQuery({
    queryKey: financeKeys.overview(viewer, params ?? {}),
    queryFn: () => financeApi.overview(params!),
    enabled: !!viewer && !!params,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
}

export function useFinanceTrend(params: FinanceParams | null, split: FinanceTrendSplit) {
  const viewer = useViewerId();
  return useQuery({
    queryKey: financeKeys.trend(viewer, params ?? {}, split),
    queryFn: () => financeApi.trend(params!, split),
    enabled: !!viewer && !!params,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
}

export function useFinanceReport(params: FinanceParams | null, report: FinanceReportParams) {
  const viewer = useViewerId();
  return useQuery({
    queryKey: financeKeys.report(viewer, params ?? {}, report),
    queryFn: () => financeApi.report(params!, report),
    enabled: !!viewer && !!params,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
}

/** Account search for people who can see every account; runs while open. */
export function useFinanceAccounts(q: string, enabled: boolean) {
  const viewer = useViewerId();
  return useQuery({
    queryKey: financeKeys.accounts(viewer, q),
    queryFn: () => financeApi.accounts(q),
    enabled: !!viewer && enabled,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
}

/** The signed-in user's own balance, bank account and payment requests. */
export function useMyPayouts(enabled: boolean) {
  const viewer = useViewerId();
  return useQuery({
    queryKey: financeKeys.payouts(viewer),
    queryFn: financeApi.myPayouts,
    enabled: !!viewer && enabled,
    staleTime: 30 * 1000,
  });
}
