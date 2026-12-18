'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { ghostButton, fieldClass } from '@/components/analytics/stream/ui';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/class-names';
import {
  overlapLinesFrom,
  royaltiesAdminApi,
  royaltiesAdminKeys,
  type RoyaltyStatementDetail,
} from '@/lib/api/royalties-admin';
import { getErrorMessage } from '@/lib/get-error-message';
import { formatInr, formatPeriod } from '@/lib/royalties/format';
import { Notice } from './royalty-ui';

type Open = 'publish' | 'discard' | 'revert' | null;

const primaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white hover:bg-violet-600 disabled:cursor-not-allowed disabled:opacity-60';
const dangerButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60';

/**
 * Publish / discard a draft, or revert a published statement. Each action
 * asks for confirmation and says exactly what will change for artists.
 */
export function StatementActions({
  statement,
  onDiscarded,
}: {
  statement: RoyaltyStatementDetail;
  onDiscarded: () => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<Open>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOverlap, setConfirmOverlap] = useState(false);
  const [serverOverlap, setServerOverlap] = useState<number | null>(null);
  const [reason, setReason] = useState('');

  const overlap = serverOverlap ?? statement.overlapLines;
  const period = formatPeriod(statement.periodFrom, statement.periodTo);
  const owners = statement.byOwner.length;

  const reset = () => {
    setOpen(null);
    setConfirmOverlap(false);
    setServerOverlap(null);
    setReason('');
  };
  /** Cancel, Escape or the overlay: ignored while a request is running. */
  const close = () => {
    if (!busy) reset();
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: royaltiesAdminKeys.all });

  const run = async (action: () => Promise<unknown>, success: string, after?: () => void) => {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      setBusy(false);
      reset();
      after?.();
      await refresh();
    } catch (error) {
      setBusy(false);
      const lines = overlapLinesFrom(error);
      if (lines !== null) {
        setServerOverlap(lines);
        setConfirmOverlap(false);
        return;
      }
      toast.error(getErrorMessage(error, 'Something went wrong'));
    }
  };

  const publish = () =>
    run(
      () => royaltiesAdminApi.publish(statement.id, confirmOverlap),
      `Published ${period}. Artists can now see their earnings.`,
    );
  const discard = () =>
    run(() => royaltiesAdminApi.discard(statement.id), 'Draft discarded', onDiscarded);
  const revert = () =>
    run(
      () => royaltiesAdminApi.revert(statement.id, reason.trim()),
      `Reverted ${period}. It no longer counts toward earnings.`,
    );

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {statement.status === 'draft' ? (
          <>
            <button type="button" className={primaryButton} onClick={() => setOpen('publish')}>
              Publish
            </button>
            <button type="button" className={ghostButton} onClick={() => setOpen('discard')}>
              Discard draft
            </button>
          </>
        ) : null}
        {statement.status === 'published' ? (
          <button type="button" className={ghostButton} onClick={() => setOpen('revert')}>
            Revert
          </button>
        ) : null}
      </div>

      <Dialog open={open === 'publish'} onOpenChange={(o) => (o ? setOpen('publish') : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish {period}?</DialogTitle>
            <DialogDescription>
              {owners} artist{owners === 1 ? '' : 's'} will see earnings from {formatInr(statement.matchedAmount)} of
              royalties, at their current plan&apos;s share (free plan 80%). The share is fixed now and won&apos;t change
              if they switch plan later.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {statement.unmatchedLines > 0 ? (
              <Notice title={`${formatInr(statement.unmatchedAmount)} has no owner yet`}>
                {statement.unmatchedLines} line{statement.unmatchedLines === 1 ? '' : 's'} will be held. You can link
                them later from “Royalties with no owner”.
              </Notice>
            ) : null}
            {overlap > 0 ? (
              <Notice tone="danger" title={`${overlap} line${overlap === 1 ? ' is' : 's are'} already published`}>
                Same ISRC, store and month as a published statement. Publishing counts them a second time. If this file
                was uploaded by mistake, cancel and discard it.
                <label className="mt-2 flex items-start gap-2 font-semibold">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-violet-500"
                    checked={confirmOverlap}
                    onChange={(e) => setConfirmOverlap(e.target.checked)}
                  />
                  These are new earnings; count them again.
                </label>
              </Notice>
            ) : null}
          </div>
          <DialogFooter className="flex justify-end gap-2">
            <button type="button" className={ghostButton} onClick={close} disabled={busy}>
              Cancel
            </button>
            <button
              type="button"
              className={primaryButton}
              onClick={publish}
              disabled={busy || (overlap > 0 && !confirmOverlap)}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Publish
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={open === 'discard'} onOpenChange={(o) => (o ? setOpen('discard') : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard this draft?</DialogTitle>
            <DialogDescription>
              “{statement.fileName}” and its {statement.lineCount} lines are deleted. Artists never saw it. You can upload
              the file again afterwards.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex justify-end gap-2">
            <button type="button" className={ghostButton} onClick={close} disabled={busy}>
              Cancel
            </button>
            <button type="button" className={dangerButton} onClick={discard} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Discard
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={open === 'revert'} onOpenChange={(o) => (o ? setOpen('revert') : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revert {period}?</DialogTitle>
            <DialogDescription>
              {formatInr(statement.userAmount)} disappears from {owners} artist{owners === 1 ? '’s' : 's’'} earnings. The
              lines are kept for the record; this can&apos;t be undone, but you can upload a corrected file.
            </DialogDescription>
          </DialogHeader>
          <label className="grid gap-1.5 text-sm font-semibold">
            Reason (kept with the statement)
            <textarea
              className={cn(fieldClass, 'min-h-24 py-2')}
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Wrong file: this was the August statement"
            />
          </label>
          <DialogFooter className="flex justify-end gap-2">
            <button type="button" className={ghostButton} onClick={close} disabled={busy}>
              Cancel
            </button>
            <button type="button" className={dangerButton} onClick={revert} disabled={busy || reason.trim().length < 3}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Revert
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
