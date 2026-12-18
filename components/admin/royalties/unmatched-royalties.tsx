'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link2, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { EmptyNote, Section, Skeleton, ghostButton } from '@/components/analytics/stream/ui';
import { royaltiesAdminApi, royaltiesAdminKeys, useUnmatchedRoyalties } from '@/lib/api/royalties-admin';
import { getErrorMessage } from '@/lib/get-error-message';
import { formatCount, formatInr, formatMonth } from '@/lib/royalties/format';
import { MiniTable, UNMATCHED_REASON_LABELS } from './royalty-ui';

/**
 * Published royalties whose ISRC matched no single owner. Their money is held.
 * After fixing the release (add the ISRC, or remove it from the wrong user's
 * release), "Link to releases" gives the lines to the owner.
 */
export function UnmatchedRoyalties({ enabled }: { enabled: boolean }) {
  const queryClient = useQueryClient();
  const query = useUnmatchedRoyalties(enabled);
  const [busy, setBusy] = useState(false);
  const data = query.data;

  const relink = async () => {
    setBusy(true);
    try {
      const result = await royaltiesAdminApi.relink();
      if (result.linkedLines) {
        toast.success(
          `Linked ${formatCount(result.linkedLines)} lines (${formatInr(result.linkedAmount)}). ${formatCount(result.stillUnmatched)} still have no owner.`,
        );
      } else {
        toast(`No new matches. ${formatCount(result.stillUnmatched)} lines still have no owner.`);
      }
      await queryClient.invalidateQueries({ queryKey: royaltiesAdminKeys.all });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Linking failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section
      title="Royalties with no owner"
      note="From published statements. The money is held until the ISRC is on exactly one user's release. Fix the release, then link."
      actions={
        data?.total ? (
          <button type="button" className={ghostButton} onClick={relink} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Link2 className="h-4 w-4" aria-hidden />}
            Link to releases
          </button>
        ) : null
      }
    >
      {query.isPending ? (
        <Skeleton className="h-24" />
      ) : !data?.total ? (
        <EmptyNote>Every published royalty has an owner.</EmptyNote>
      ) : (
        <>
          <p className="mb-3 text-sm text-zinc-400">
            {formatCount(data.total)} ISRC{data.total === 1 ? '' : 's'} · {formatInr(data.amount)} held
          </p>
          <MiniTable
            head={['ISRC', 'Song', 'Artist on file', 'Why', 'Months', 'Lines', 'Royalty']}
            numericFrom={5}
            rows={data.items.map((u) => [
              <span key="i" className="font-mono text-xs">{u.isrc}</span>,
              u.songName ?? '—',
              u.artistName ?? '—',
              <span key="w" className="text-amber-300">{UNMATCHED_REASON_LABELS[u.reason]}</span>,
              u.months.map(formatMonth).join(', '),
              formatCount(u.lines),
              formatInr(u.amount),
            ])}
          />
          <p className="mt-3 text-xs text-zinc-500">
            Linked lines use the owner&apos;s plan share at the time you link them.
          </p>
        </>
      )}
    </Section>
  );
}
