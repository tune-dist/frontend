'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Copy, Loader2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { fieldClass, ghostButton, Skeleton } from '@/components/analytics/stream/ui';
import { formatDay, PayoutStatusChip } from '@/components/finance/payments-panel';
import { Notice } from '@/components/admin/royalties/royalty-ui';
import { payoutsAdminApi, payoutsAdminKeys, useAdminPayout } from '@/lib/api/payouts-admin';
import { getErrorMessage } from '@/lib/get-error-message';
import { cn } from '@/lib/class-names';
import { formatInr } from '@/lib/royalties/format';

const primaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white hover:bg-violet-600 disabled:cursor-not-allowed disabled:opacity-60';
const dangerButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function Row({ label, value, copy }: { label: string; value: ReactNode; copy?: string | null }) {
  return (
    <div className="grid grid-cols-[9rem_minmax(0,1fr)_auto] items-center gap-2 border-b border-border py-2 text-sm last:border-0">
      <span className="text-zinc-500">{label}</span>
      <span className="truncate font-semibold">{value}</span>
      {copy ? (
        <button
          type="button"
          aria-label={`Copy ${label.toLowerCase()}`}
          className="grid h-8 w-8 place-content-center rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          onClick={() =>
            navigator.clipboard
              .writeText(copy)
              .then(() => toast.success(`${label} copied`))
              .catch(() => toast.error('Could not copy'))
          }
        >
          <Copy className="h-4 w-4" aria-hidden />
        </button>
      ) : (
        <span />
      )}
    </div>
  );
}

/**
 * One payment request with the full bank details (the server records each
 * opening). The payout team transfers the money in their bank, then marks
 * it paid with the UTR, or rejects it with a reason the artist will see.
 */
export function PayoutDetailDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const detail = useAdminPayout(id);
  const [mode, setMode] = useState<'view' | 'paid' | 'reject'>('view');
  const [utr, setUtr] = useState('');
  const [paidOn, setPaidOn] = useState(today());
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setMode('view');
    setUtr('');
    setPaidOn(today());
    setReason('');
    setError(null);
  };
  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      toast.success(success);
      setBusy(false);
      reset();
      onClose();
    } catch (err) {
      setBusy(false);
      setError(getErrorMessage(err, 'Something went wrong'));
    } finally {
      await queryClient.invalidateQueries({ queryKey: payoutsAdminKeys.all });
    }
  };

  const d = detail.data;
  const cleanUtr = utr.trim().toUpperCase();
  const utrValid = /^[A-Z0-9]{6,30}$/.test(cleanUtr);

  return (
    <Dialog open={!!id} onOpenChange={(o) => (o ? undefined : close())}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{d ? `${d.reference} · ${formatInr(d.amount)}` : 'Payment request'}</DialogTitle>
          <DialogDescription>
            {d?.user ? `${d.user.fullName} · ${d.user.email}` : 'Loading…'}
          </DialogDescription>
        </DialogHeader>

        {!d ? (
          detail.isError ? (
            <Notice tone="danger" title="Could not load this request">
              {getErrorMessage(detail.error, 'Please try again.')}
            </Notice>
          ) : (
            <Skeleton className="h-56" />
          )
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-400">
              <PayoutStatusChip status={d.status} />
              <span>Requested {formatDay(d.requestedAt)}</span>
              {d.decidedAt ? (
                <span>
                  · {d.status === 'paid' ? 'Paid' : 'Rejected'} {formatDay(d.decidedAt)}
                  {d.decidedByName ? ` by ${d.decidedByName}` : ''}
                </span>
              ) : null}
            </div>

            <div className="rounded-xl border border-border bg-zinc-900/40 px-4 py-1">
              <Row label="Amount" value={formatInr(d.amount)} copy={d.amount.toFixed(2)} />
              <Row label="Account holder" value={d.holderName} copy={d.holderName} />
              <Row label="Bank" value={d.bankName} />
              <Row
                label="Account number"
                value={<span className="font-mono">{d.accountNumber ?? `•••• ${d.last4}`}</span>}
                copy={d.accountNumber}
              />
              <Row label="IFSC" value={<span className="font-mono">{d.ifsc}</span>} copy={d.ifsc} />
              <Row
                label="PAN"
                value={<span className="font-mono">{d.pan ?? (d.panLast4 ? `•••••••${d.panLast4}` : 'Not given')}</span>}
                copy={d.pan}
              />
              {d.status === 'paid' ? (
                <>
                  <Row label="UTR" value={<span className="font-mono">{d.utr}</span>} copy={d.utr} />
                  <Row label="Sent on" value={formatDay(d.paidOn)} />
                </>
              ) : null}
              {d.status === 'rejected' ? <Row label="Reason" value={d.rejectReason} /> : null}
            </div>

            {d.accountNumber === null ? (
              <Notice tone="danger" title="The account number can't be read">
                The encryption key on this server doesn’t match the one it was saved with. Don’t pay this request; ask
                the artist to save their bank account again.
              </Notice>
            ) : null}

            <p className="text-[12.5px] text-zinc-500">
              Artist totals now: earned {formatInr(d.artistTotals.earned)} · paid {formatInr(d.artistTotals.paid)} ·
              balance {formatInr(d.artistTotals.balance)}.
              {d.artistTotals.balance < 0
                ? ' The balance is negative: a statement was reverted after this request. Check before paying.'
                : ''}
            </p>

            {d.status === 'requested' && mode === 'paid' ? (
              <div className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-semibold text-zinc-400">
                  Bank reference (UTR)
                  <input
                    className={cn(fieldClass, 'w-full font-mono uppercase')}
                    value={utr}
                    onChange={(e) => setUtr(e.target.value)}
                    maxLength={30}
                    autoFocus
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold text-zinc-400">
                  Sent on
                  <input
                    type="date"
                    className={cn(fieldClass, 'w-full')}
                    value={paidOn}
                    max={today()}
                    onChange={(e) => setPaidOn(e.target.value)}
                  />
                </label>
                <p className="text-[12.5px] text-zinc-500 sm:col-span-2">
                  Only mark it paid after the transfer has gone through. The artist gets an email with the UTR.
                </p>
              </div>
            ) : null}

            {d.status === 'requested' && mode === 'reject' ? (
              <label className="grid gap-1 rounded-xl border border-border p-4 text-xs font-semibold text-zinc-400">
                Reason (the artist sees this)
                <textarea
                  className={cn(fieldClass, 'min-h-[84px] w-full py-2')}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                  autoFocus
                  placeholder="e.g. The IFSC doesn't match the bank. Please update your bank account and request again."
                />
                <span className="font-normal text-zinc-500">The amount goes back to their balance.</span>
              </label>
            ) : null}

            {error ? (
              <p role="alert" className="text-sm text-red-400">
                {error}
              </p>
            ) : null}
          </div>
        )}

        <DialogFooter className="flex flex-wrap justify-end gap-2">
          {d?.status === 'requested' && mode === 'view' ? (
            <>
              <button type="button" className={ghostButton} onClick={() => setMode('reject')}>
                Reject
              </button>
              <button
                type="button"
                className={primaryButton}
                onClick={() => setMode('paid')}
                disabled={d.accountNumber === null}
              >
                Mark as paid
              </button>
            </>
          ) : d?.status === 'requested' && mode === 'paid' ? (
            <>
              <button type="button" className={ghostButton} onClick={() => setMode('view')} disabled={busy}>
                Back
              </button>
              <button
                type="button"
                className={primaryButton}
                disabled={busy || !utrValid || !paidOn}
                onClick={() =>
                  run(
                    () => payoutsAdminApi.markPaid(d.id, cleanUtr, paidOn),
                    `${d.reference} marked paid. The artist has been emailed.`,
                  )
                }
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                Confirm paid {formatInr(d.amount)}
              </button>
            </>
          ) : d?.status === 'requested' && mode === 'reject' ? (
            <>
              <button type="button" className={ghostButton} onClick={() => setMode('view')} disabled={busy}>
                Back
              </button>
              <button
                type="button"
                className={dangerButton}
                disabled={busy || reason.trim().length < 3}
                onClick={() =>
                  run(
                    () => payoutsAdminApi.reject(d.id, reason.trim()),
                    `${d.reference} rejected. The artist has been emailed.`,
                  )
                }
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                Reject request
              </button>
            </>
          ) : (
            <button type="button" className={ghostButton} onClick={close}>
              Close
            </button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
