'use client';

import { Landmark, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useMyPayouts, type PayoutStatus } from '@/lib/api/finance';
import { cn } from '@/lib/class-names';
import { formatInr } from '@/lib/royalties/format';
import { EmptyNote, ghostButton, Skeleton } from '@/components/analytics/stream/ui';
import { EditBankAccountDialog } from './payout-dialogs';

const STATUS: Record<PayoutStatus, { label: string; className: string }> = {
  requested: { label: 'Requested', className: 'bg-amber-500/15 text-amber-300' },
  paid: { label: 'Paid', className: 'bg-green-500/15 text-green-300' },
  rejected: { label: 'Not paid', className: 'bg-red-500/15 text-red-300' },
};

export function PayoutStatusChip({ status }: { status: PayoutStatus }) {
  const s = STATUS[status];
  return <span className={cn('rounded-full px-2.5 py-1 text-xs font-bold', s.className)}>{s.label}</span>;
}

export const formatDay = (iso: string | null) =>
  iso
    ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '–';

/** The signed-in artist's payment requests and the bank account they go to. */
export function PaymentsPanel() {
  const payouts = useMyPayouts(true);
  const [editing, setEditing] = useState(false);
  const data = payouts.data;

  if (!data) return <Skeleton className="h-40" />;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-zinc-900/40 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-content-center rounded-lg bg-violet-500/10 text-violet-400">
            <Landmark className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 text-sm">
            {data.account ? (
              <>
                <b className="block truncate">
                  {data.account.bankName} · ending {data.account.last4}
                </b>
                <span className="text-zinc-400">
                  {data.account.holderName} · {data.account.ifsc}
                  {data.account.panLast4 ? ` · PAN ending ${data.account.panLast4}` : ''}
                </span>
                {!data.account.complete ? (
                  <span className="mt-1 block text-amber-300">Add your PAN before your next payment request.</span>
                ) : null}
              </>
            ) : (
              <>
                <b className="block">No bank account yet</b>
                <span className="text-zinc-400">You’ll be asked for it when you request your first payment.</span>
              </>
            )}
          </div>
        </div>
        {data.canWithdraw ? (
          <button type="button" className={ghostButton} onClick={() => setEditing(true)}>
            {!data.account ? 'Add bank account' : data.account.complete ? 'Change bank account' : 'Add PAN'}
          </button>
        ) : null}
      </div>

      {data.history.length ? (
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-400">
          <span>
            Paid to you: <b className="tabular-nums text-green-400">{formatInr(data.paid)}</b>
          </span>
          {data.pending > 0 ? (
            <span>
              Waiting to be sent: <b className="tabular-nums text-amber-300">{formatInr(data.pending)}</b>
            </span>
          ) : null}
        </div>
      ) : null}

      {data.history.length ? (
        <div className="overflow-x-auto rounded-[10px] border border-border">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="bg-zinc-900/50 text-xs font-bold text-zinc-500">
                <th className="border-b border-border px-2.5 py-2.5 text-start">Date</th>
                <th className="border-b border-border px-2.5 py-2.5 text-start">Request</th>
                <th className="border-b border-border px-2.5 py-2.5 text-start">Bank account</th>
                <th className="border-b border-border px-2.5 py-2.5 text-start">Status</th>
                <th className="border-b border-border px-2.5 py-2.5 text-end">Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.history.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="border-b border-border px-2.5 py-2.5 whitespace-nowrap">{formatDay(r.requestedAt)}</td>
                  <td className="border-b border-border px-2.5 py-2.5 font-mono text-[12.5px]">{r.reference}</td>
                  <td className="border-b border-border px-2.5 py-2.5">
                    {r.bankName} · ending {r.last4}
                  </td>
                  <td className="border-b border-border px-2.5 py-2.5">
                    <PayoutStatusChip status={r.status} />
                    {r.status === 'paid' ? (
                      <div className="mt-1 text-xs text-zinc-500">
                        Sent {formatDay(r.paidOn)} · UTR {r.utr}
                      </div>
                    ) : r.status === 'rejected' ? (
                      <div className="mt-1 max-w-[28em] text-xs text-zinc-400">
                        {r.rejectReason} The amount is back in your balance.
                      </div>
                    ) : null}
                  </td>
                  <td className="border-b border-border px-2.5 py-2.5 text-end font-semibold tabular-nums">
                    {formatInr(r.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 px-4 py-6 text-center text-sm text-zinc-400">
          <span className="grid h-10 w-10 place-content-center rounded-xl bg-violet-500/10 text-violet-400">
            <Wallet className="h-5 w-5" aria-hidden />
          </span>
          <EmptyNote>No payments yet. Your payment requests and their status will show here.</EmptyNote>
        </div>
      )}

      <EditBankAccountDialog open={editing} onOpenChange={setEditing} hasAccount={!!data.account} />
    </div>
  );
}
