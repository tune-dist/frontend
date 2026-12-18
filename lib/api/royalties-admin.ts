'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import apiClient from '../api-client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Client for /admin/royalties (MANAGE_ROYALTIES). Amounts are rupees with up
 * to six decimals, as the statements report them.
 */

export type RoyaltyStatementStatus = 'draft' | 'published' | 'reverted';
export type UnmatchedReason = 'no_release' | 'many_owners' | 'owner_missing';
export type RoyaltyLineFilter = 'all' | 'matched' | 'unmatched';

export interface RoyaltyStatement {
  id: string;
  fileName: string;
  status: RoyaltyStatementStatus;
  periodFrom: string;
  periodTo: string;
  lineCount: number;
  units: number;
  amount: number;
  matchedLines: number;
  matchedAmount: number;
  unmatchedLines: number;
  unmatchedAmount: number;
  /** Artists' total share; null until published. */
  userAmount: number | null;
  unknownStores: string[];
  invalidIsrcLines: number;
  duplicateKeys: number;
  uploadedBy?: string;
  createdAt?: string;
  publishedBy: string | null;
  publishedAt: string | null;
  revertedBy: string | null;
  revertedAt: string | null;
  revertReason: string | null;
}

export interface RoyaltyStatementDetail extends RoyaltyStatement {
  overlapLines: number;
  byMonth: Array<{ month: string; lines: number; units: number; amount: number }>;
  byStore: Array<{ store: string; storeLabel: string; lines: number; units: number; amount: number }>;
  byOwner: Array<{
    userId: string;
    fullName?: string;
    email?: string;
    lines: number;
    amount: number;
    userAmount: number | null;
  }>;
  unmatched: Array<{
    isrc: string;
    reason: UnmatchedReason;
    songName?: string;
    artistName?: string;
    lines: number;
    amount: number;
  }>;
}

export interface RoyaltyStatementList {
  items: RoyaltyStatement[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface RoyaltyLineItem {
  id: string;
  lineNumber: number;
  isrc: string;
  store: string;
  storeLabel: string;
  month: string;
  paymentMonth?: string;
  songName?: string;
  albumName?: string;
  artistName?: string;
  labelName?: string;
  units: number;
  amount: number;
  ownerUserId: string | null;
  releaseId: string | null;
  unmatchedReason: UnmatchedReason | null;
  planKey: string | null;
  keepPercent: number | null;
  userAmount: number | null;
}

export interface RoyaltyLinePage {
  items: RoyaltyLineItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface UnmatchedRoyalties {
  total: number;
  amount: number;
  items: Array<{
    isrc: string;
    reason: UnmatchedReason;
    songName?: string;
    artistName?: string;
    lines: number;
    amount: number;
    months: string[];
  }>;
}

export interface RelinkResult {
  checkedLines: number;
  linkedLines: number;
  linkedAmount: number;
  stillUnmatched: number;
}

const BASE = '/admin/royalties';

export const royaltiesAdminApi = {
  list: async (page = 1, limit = 20) =>
    (await apiClient.get<RoyaltyStatementList>(`${BASE}/statements`, { params: { page, limit } })).data,

  get: async (id: string) =>
    (await apiClient.get<RoyaltyStatementDetail>(`${BASE}/statements/${id}`)).data,

  lines: async (id: string, params: { page: number; filter: RoyaltyLineFilter; q: string }) =>
    (
      await apiClient.get<RoyaltyLinePage>(`${BASE}/statements/${id}/lines`, {
        params: { ...params, q: params.q.trim() || undefined },
      })
    ).data,

  upload: async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return (
      await apiClient.post<RoyaltyStatementDetail>(`${BASE}/statements`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data;
  },

  publish: async (id: string, confirmOverlap: boolean) =>
    (await apiClient.post<RoyaltyStatementDetail>(`${BASE}/statements/${id}/publish`, { confirmOverlap }))
      .data,

  revert: async (id: string, reason: string) =>
    (await apiClient.post<RoyaltyStatementDetail>(`${BASE}/statements/${id}/revert`, { reason })).data,

  discard: async (id: string) =>
    (await apiClient.delete<{ discarded: boolean; id: string }>(`${BASE}/statements/${id}`)).data,

  unmatched: async () => (await apiClient.get<UnmatchedRoyalties>(`${BASE}/unmatched`)).data,

  relink: async () => (await apiClient.post<RelinkResult>(`${BASE}/unmatched/relink`)).data,
};

/** Line-by-line problems the server found in an uploaded file, if any. */
export function uploadIssues(error: unknown): Array<{ line: number; message: string }> {
  if (!isAxiosError(error)) return [];
  const issues = (error.response?.data as { issues?: unknown } | undefined)?.issues;
  return Array.isArray(issues)
    ? issues.filter(
        (i): i is { line: number; message: string } =>
          typeof i?.line === 'number' && typeof i?.message === 'string',
      )
    : [];
}

/** Lines already published, when publish was refused for overlap. */
export function overlapLinesFrom(error: unknown): number | null {
  if (!isAxiosError(error)) return null;
  const data = error.response?.data as { code?: string; overlapLines?: number } | undefined;
  return data?.code === 'ROYALTY_OVERLAP' ? (data.overlapLines ?? 0) : null;
}

export const royaltiesAdminKeys = {
  all: ['royalties-admin'] as const,
  list: (page: number) => ['royalties-admin', 'list', page] as const,
  detail: (id: string) => ['royalties-admin', 'detail', id] as const,
  lines: (id: string, page: number, filter: RoyaltyLineFilter, q: string) =>
    ['royalties-admin', 'lines', id, page, filter, q] as const,
  unmatched: ['royalties-admin', 'unmatched'] as const,
};

function useSignedIn() {
  const { user } = useAuth();
  return !!user?._id;
}

export function useRoyaltyStatements(page: number, enabled: boolean) {
  const signedIn = useSignedIn();
  return useQuery({
    queryKey: royaltiesAdminKeys.list(page),
    queryFn: () => royaltiesAdminApi.list(page),
    enabled: signedIn && enabled,
    placeholderData: keepPreviousData,
  });
}

export function useRoyaltyStatement(id: string) {
  const signedIn = useSignedIn();
  return useQuery({
    queryKey: royaltiesAdminKeys.detail(id),
    queryFn: () => royaltiesAdminApi.get(id),
    enabled: signedIn && !!id,
  });
}

export function useRoyaltyLines(id: string, page: number, filter: RoyaltyLineFilter, q: string) {
  const signedIn = useSignedIn();
  return useQuery({
    queryKey: royaltiesAdminKeys.lines(id, page, filter, q),
    queryFn: () => royaltiesAdminApi.lines(id, { page, filter, q }),
    enabled: signedIn && !!id,
    placeholderData: keepPreviousData,
  });
}

export function useUnmatchedRoyalties(enabled: boolean) {
  const signedIn = useSignedIn();
  return useQuery({
    queryKey: royaltiesAdminKeys.unmatched,
    queryFn: royaltiesAdminApi.unmatched,
    enabled: signedIn && enabled,
  });
}
