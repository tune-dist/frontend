'use client';

import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ExternalLink, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { adminArtistsApi, type ClaimItem } from '@/lib/api/artists';
import { getErrorMessage } from '@/lib/get-error-message';
import { formatDate, Pager, Pill, SELECT_CLASS } from './roster-shared';

const RELATION: Record<string, string> = { artist: 'The artist', manager: 'Artist manager', label: 'Label representative' };

export function RosterClaimsTab() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const params = { status: status === 'all' ? undefined : status, page, limit: 25 };
  const claims = useQuery({
    queryKey: ['admin-artist-claims', params],
    queryFn: () => adminArtistsApi.claims(params),
    placeholderData: keepPreviousData,
  });

  const review = useMutation({
    mutationFn: ({ claim, action, note }: { claim: ClaimItem; action: 'approve' | 'reject' | 'revoke'; note?: string }) =>
      adminArtistsApi.reviewClaim(claim.id, action, note),
    onSuccess: (c) => {
      toast.success(`Request ${c.status}`);
      queryClient.invalidateQueries({ queryKey: ['admin-artist-claims'] });
      queryClient.invalidateQueries({ queryKey: ['admin-artists'] });
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Could not update the request')),
  });

  const openProofs = async (claim: ClaimItem) => {
    try {
      const urls = await adminArtistsApi.claimProofs(claim.id);
      urls.forEach((u) => window.open(u, '_blank', 'noopener,noreferrer'));
    } catch (e) {
      toast.error(getErrorMessage(e, 'Could not open the proof files'));
    }
  };

  const act = (claim: ClaimItem, action: 'approve' | 'reject' | 'revoke') => {
    const note = window.prompt(`Note for the history (optional) — ${action} ${claim.artist?.name ?? ''}`) ?? undefined;
    review.mutate({ claim, action, note: note?.trim() || undefined });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-sm text-muted-foreground">
          Approving makes the person an owner: they can edit the photo, bio and links. Enough proof for an artist is a
          Spotify for Artists or YouTube Studio screenshot of this profile plus a photo ID; for a manager or label, a
          signed authorisation from the artist or label plus their ID. The blue tick is granted separately in Edit.
        </p>
        <select className={SELECT_CLASS} value={status} aria-label="Status" onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="revoked">Revoked</option>
          <option value="all">All</option>
        </select>
      </div>
      {claims.isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Artist</TableHead>
                  <TableHead>Requested by</TableHead>
                  <TableHead>Proof</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {claims.data?.items.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      {c.artist ? (
                        <a className="font-medium hover:underline" href={`/artists/${c.artist.slug}`} target="_blank" rel="noreferrer">
                          {c.artist.name}
                        </a>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>
                      <div>{c.user?.name || '—'}</div>
                      <div className="text-xs text-muted-foreground">{c.user?.email}</div>
                      <div className="text-xs text-muted-foreground">{RELATION[c.relation]}</div>
                    </TableCell>
                    <TableCell className="max-w-[260px] text-xs">
                      {c.origin === 'own_release' ? (
                        <span className="inline-block rounded-full border px-2 py-0.5 text-muted-foreground">Chosen from own release</span>
                      ) : null}
                      {c.proofCount ? (
                        <button type="button" className="inline-flex items-center gap-1 text-primary hover:underline" onClick={() => openProofs(c)}>
                          {c.proofCount} file{c.proofCount > 1 ? 's' : ''} <ExternalLink className="h-3 w-3" />
                        </button>
                      ) : null}
                      {c.evidenceLinks.map((l) => (
                        <a key={l} className="block truncate text-muted-foreground hover:underline" href={l} target="_blank" rel="noopener noreferrer nofollow">
                          {l}
                        </a>
                      ))}
                      {c.note ? <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{c.note}</p> : null}
                    </TableCell>
                    <TableCell>
                      <Pill tone={c.status}>{c.status}</Pill>
                      {c.reviewNote ? <div className="mt-1 text-xs text-muted-foreground">{c.reviewNote}</div> : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDate(c.createdAt)}
                      {c.reviewedAt ? <div className="text-muted-foreground">reviewed {formatDate(c.reviewedAt)}</div> : null}
                    </TableCell>
                    <TableCell className="space-x-2 whitespace-nowrap text-right">
                      {c.status === 'pending' ? (
                        <>
                          <Button size="sm" disabled={review.isPending} onClick={() => act(c, 'approve')}>
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => act(c, 'reject')}>
                            Reject
                          </Button>
                        </>
                      ) : c.status === 'approved' ? (
                        <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => act(c, 'revoke')}>
                          Revoke access
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {!claims.data?.items.length ? <p className="py-10 text-center text-muted-foreground">No requests here.</p> : null}
          <Pager page={page} limit={25} total={claims.data?.total ?? 0} onPage={setPage} />
        </>
      )}
    </div>
  );
}
