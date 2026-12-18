'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import PageLoading from '@/components/dashboard/page-loading';
import { PayoutDetailDialog } from '@/components/admin/payouts/payout-detail-dialog';
import { EmptyNote, fieldClass, ghostButton, Segmented, Skeleton } from '@/components/analytics/stream/ui';
import { formatDay } from '@/components/finance/payments-panel';
import { useAuth } from '@/contexts/AuthContext';
import type { PayoutStatus } from '@/lib/api/finance';
import { useAdminPayouts } from '@/lib/api/payouts-admin';
import { cn } from '@/lib/class-names';
import { canManagePayouts } from '@/lib/permissions';
import { formatInr } from '@/lib/royalties/format';

const STATUSES: PayoutStatus[] = ['requested', 'paid', 'rejected'];
const LABELS: Record<PayoutStatus, string> = { requested: 'Waiting', paid: 'Paid', rejected: 'Rejected' };

/**
 * Payout Requests (MANAGE_PAYOUTS): artists ask to be paid their balance;
 * the team pays by bank transfer and records the UTR here. The open request
 * is kept in the URL (?request=<id>).
 */
function PayoutRequests() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const allowed = canManagePayouts(user);

  const status = (STATUSES as string[]).includes(searchParams.get('status') ?? '')
    ? (searchParams.get('status') as PayoutStatus)
    : 'requested';
  const openId = searchParams.get('request');
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  useEffect(() => setPage(1), [status, q]);
  useEffect(() => {
    if (user && !allowed) router.replace('/dashboard');
  }, [user, allowed, router]);

  const list = useAdminPayouts(status, page, q, allowed);

  const go = (next: { status?: PayoutStatus; request?: string | null }) => {
    const params = new URLSearchParams();
    const s = next.status ?? status;
    if (s !== 'requested') params.set('status', s);
    const r = next.request === undefined ? openId : next.request;
    if (r) params.set('request', r);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  if (!user || !allowed) return <PageLoading />;

  const data = list.data;
  const waiting = data?.counts.requested;

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-4 pb-8">
      <div>
        <h1 className="text-3xl font-bold leading-tight">
          <span className="animated-gradient">Payout</span> Requests
        </h1>
        <p className="mt-1 text-muted-foreground">
          Artists ask to be paid their balance. Transfer the money from the bank, then mark the request paid with the
          bank reference (UTR).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {STATUSES.map((s) => (
          <div
            key={s}
            className="glass-card rounded-xl border p-5 hover:border-border hover:bg-card/50 hover:shadow-none"
          >
            <div className="text-[13px] font-semibold text-muted-foreground">{LABELS[s]}</div>
            {data ? (
              <>
                <b className="mt-1 block text-[26px] font-extrabold tabular-nums">
                  {formatInr(data.counts[s].amount)}
                </b>
                <span className="text-[12.5px] text-zinc-500">
                  {data.counts[s].count} request{data.counts[s].count === 1 ? '' : 's'}
                </span>
              </>
            ) : (
              <Skeleton className="mt-2 h-9 w-32" />
            )}
          </div>
        ))}
      </div>

      <section className="glass-card rounded-xl border p-5 hover:border-border hover:bg-card/50 hover:shadow-none">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Status"
            value={status}
            onChange={(s) => go({ status: s, request: null })}
            options={STATUSES.map((s) => ({
              value: s,
              label: s === 'requested' && waiting?.count ? `Waiting (${waiting.count})` : LABELS[s],
            }))}
          />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search request, name or email"
            aria-label="Search payment requests"
            maxLength={100}
            className={cn(fieldClass, 'w-full sm:w-72')}
          />
        </div>

        {!data ? (
          <Skeleton className="h-60" />
        ) : (
          <>
            <div className="overflow-x-auto rounded-[10px] border border-border">
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr className="bg-zinc-900/50 text-xs font-bold text-zinc-500">
                    <th className="border-b border-border px-2.5 py-2.5 text-start">Requested</th>
                    <th className="border-b border-border px-2.5 py-2.5 text-start">Request</th>
                    <th className="border-b border-border px-2.5 py-2.5 text-start">Artist</th>
                    <th className="border-b border-border px-2.5 py-2.5 text-start">Bank</th>
                    {status === 'paid' ? (
                      <th className="border-b border-border px-2.5 py-2.5 text-start">UTR</th>
                    ) : null}
                    <th className="border-b border-border px-2.5 py-2.5 text-end">Amount</th>
                    <th className="border-b border-border px-2.5 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((r) => (
                    <tr key={r.id} className="group">
                      <td className="whitespace-nowrap border-b border-border px-2.5 py-2.5 group-hover:bg-zinc-900/50">
                        {formatDay(r.requestedAt)}
                      </td>
                      <td className="border-b border-border px-2.5 py-2.5 font-mono text-[12.5px] group-hover:bg-zinc-900/50">
                        {r.reference}
                      </td>
                      <td className="max-w-[18em] border-b border-border px-2.5 py-2.5 group-hover:bg-zinc-900/50">
                        <span className="block truncate font-semibold">{r.user?.fullName || 'Account not found'}</span>
                        <span className="block truncate text-xs text-zinc-500">{r.user?.email}</span>
                      </td>
                      <td className="border-b border-border px-2.5 py-2.5 group-hover:bg-zinc-900/50">
                        {r.bankName} · ending {r.last4}
                      </td>
                      {status === 'paid' ? (
                        <td className="border-b border-border px-2.5 py-2.5 font-mono text-[12.5px] group-hover:bg-zinc-900/50">
                          {r.utr}
                        </td>
                      ) : null}
                      <td className="border-b border-border px-2.5 py-2.5 text-end font-semibold tabular-nums group-hover:bg-zinc-900/50">
                        {formatInr(r.amount)}
                      </td>
                      <td className="border-b border-border px-2.5 py-2 text-end group-hover:bg-zinc-900/50">
                        <button
                          type="button"
                          className={`${ghostButton} min-h-[34px]`}
                          onClick={() => go({ request: r.id })}
                        >
                          {status === 'requested' ? 'Review' : 'View'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.items.length ? (
                <EmptyNote>
                  {q
                    ? `Nothing matches “${q}”.`
                    : status === 'requested'
                      ? 'No payment requests waiting.'
                      : `No ${LABELS[status].toLowerCase()} requests yet.`}
                </EmptyNote>
              ) : null}
            </div>
            <div className="mt-3 flex items-center justify-end gap-2 text-[13px] text-zinc-500">
              <span>
                {data.total} request{data.total === 1 ? '' : 's'} · Page {data.page} of {data.totalPages}
              </span>
              <button
                type="button"
                className={`${ghostButton} min-h-[34px]`}
                disabled={data.page <= 1}
                onClick={() => setPage(data.page - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className={`${ghostButton} min-h-[34px]`}
                disabled={data.page >= data.totalPages}
                onClick={() => setPage(data.page + 1)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>

      <PayoutDetailDialog id={openId} onClose={() => go({ request: null })} />
    </div>
  );
}

export default function PayoutRequestsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <PayoutRequests />
    </Suspense>
  );
}
