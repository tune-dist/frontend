'use client';

import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { adminArtistsApi, type AdminArtist } from '@/lib/api/artists';
import { formatDate, Pager } from './roster-shared';

const ACTION: Record<string, string> = {
  created: 'Created',
  updated: 'Edited',
  published: 'Published',
  unpublished: 'Hidden',
  verified: 'Verified tick granted',
  verification_revoked: 'Verified tick removed',
  claim_approved: 'Claim approved',
  claim_revoked: 'Owner access revoked',
  deleted: 'Removed',
};

const show = (v: unknown) => {
  if (v === null || v === undefined || v === '') return '—';
  const text = typeof v === 'string' ? v : JSON.stringify(v);
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
};

export function RosterHistoryTab({ artist }: { artist: AdminArtist | null }) {
  const [page, setPage] = useState(1);
  const params = { artistId: artist?.id, page, limit: 25 };
  const list = useQuery({
    queryKey: ['admin-artist-history', params],
    queryFn: () => adminArtistsApi.history(params),
    placeholderData: keepPreviousData,
  });

  if (list.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {artist ? `Every change to ${artist.name}'s page.` : 'Every change to any artist page, newest first.'}
      </p>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Change</TableHead>
              <TableHead>By</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.data?.items.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="whitespace-nowrap text-xs">{formatDate(c.createdAt, true)}</TableCell>
                <TableCell>{ACTION[c.action] ?? c.action}</TableCell>
                <TableCell className="text-xs capitalize">{c.actorType === 'system' ? 'System' : c.actorType}</TableCell>
                <TableCell className="max-w-[520px] text-xs text-muted-foreground">
                  {c.fields.map((f) => (
                    <div key={f}>
                      <b className="text-foreground">{f}</b>: {show(c.before?.[f])} → {show(c.after?.[f])}
                    </div>
                  ))}
                  {c.note ? <div>{c.note}</div> : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {!list.data?.items.length ? <p className="py-10 text-center text-muted-foreground">No changes recorded yet.</p> : null}
      <Pager page={page} limit={25} total={list.data?.total ?? 0} onPage={setPage} />
    </div>
  );
}
