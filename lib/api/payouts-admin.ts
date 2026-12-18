'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import apiClient from '../api-client';
import { useAuth } from '@/contexts/AuthContext';
import type { PayoutRequest, PayoutStatus } from './finance';

/** Client for /admin/payouts (MANAGE_PAYOUTS). */

export interface AdminPayoutUser {
  id: string;
  fullName: string;
  email: string;
}

export interface AdminPayoutItem extends PayoutRequest {
  user: AdminPayoutUser | null;
}

export interface AdminPayoutList {
  status: PayoutStatus;
  counts: Record<PayoutStatus, { count: number; amount: number }>;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  items: AdminPayoutItem[];
}

export interface AdminPayoutDetail extends AdminPayoutItem {
  decidedByName: string | null;
  /** Full number; null if it could not be decrypted. */
  accountNumber: string | null;
  /** Full PAN; null if missing or unreadable. */
  pan: string | null;
  artistTotals: { earned: number; paid: number; balance: number };
}

const BASE = '/admin/payouts';

export const payoutsAdminApi = {
  list: async (status: PayoutStatus, page: number, q: string) =>
    (
      await apiClient.get<AdminPayoutList>(BASE, {
        params: { status, page, ...(q.trim() ? { q: q.trim() } : {}) },
      })
    ).data,

  get: async (id: string) => (await apiClient.get<AdminPayoutDetail>(`${BASE}/${id}`)).data,

  markPaid: async (id: string, utr: string, paidOn: string) =>
    (await apiClient.post<PayoutRequest>(`${BASE}/${id}/paid`, { utr, paidOn })).data,

  reject: async (id: string, reason: string) =>
    (await apiClient.post<PayoutRequest>(`${BASE}/${id}/reject`, { reason })).data,
};

export const payoutsAdminKeys = {
  all: ['payouts-admin'] as const,
  list: (status: PayoutStatus, page: number, q: string) => ['payouts-admin', 'list', status, page, q] as const,
  detail: (id: string) => ['payouts-admin', 'detail', id] as const,
};

export function useAdminPayouts(status: PayoutStatus, page: number, q: string, enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: payoutsAdminKeys.list(status, page, q),
    queryFn: () => payoutsAdminApi.list(status, page, q),
    enabled: !!user?._id && enabled,
    staleTime: 15 * 1000,
    placeholderData: keepPreviousData,
  });
}

/** Full bank details: only fetched while a request is open on screen. */
export function useAdminPayout(id: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: payoutsAdminKeys.detail(id ?? ''),
    queryFn: () => payoutsAdminApi.get(id!),
    enabled: !!user?._id && !!id,
    staleTime: 0,
    gcTime: 0,
  });
}
