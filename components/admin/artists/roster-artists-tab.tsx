'use client';

import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Loader2, Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PageSearchBar } from '@/components/dashboard/page-search-bar';
import { adminArtistsApi, type AdminArtist, type AdminArtistFilters } from '@/lib/api/artists';
import { getErrorMessage } from '@/lib/get-error-message';
import { Pager, Pill, SELECT_CLASS, SOURCE_LABEL } from './roster-shared';

type Status = 'all' | 'published' | 'hidden' | 'verified' | 'claimed' | 'missingPhoto';

const STATUS_FILTER: Record<Status, Partial<AdminArtistFilters>> = {
  all: {},
  published: { published: true },
  hidden: { published: false },
  verified: { verified: true },
  claimed: { claimed: true },
  missingPhoto: { missingPhoto: true },
};

export function RosterArtistsTab({
  canManage,
  onEdit,
  onCreate,
}: {
  canManage: boolean;
  onEdit: (artist: AdminArtist) => void;
  onCreate: () => void;
}) {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<Status>('all');
  const [page, setPage] = useState(1);
  const filters: AdminArtistFilters = { q: q.trim() || undefined, ...STATUS_FILTER[status], page, limit: 25 };

  const list = useQuery({
    queryKey: ['admin-artists', filters],
    queryFn: () => adminArtistsApi.list(filters),
    placeholderData: keepPreviousData,
  });

  const sync = useMutation({
    mutationFn: adminArtistsApi.sync,
    onSuccess: (s) => {
      if (s.skipped) toast('A sync is already running. Try again in a few minutes.');
      else toast.success(`Synced ${s.songs} songs from ${s.releases} releases · ${s.artistsCreated} new hidden artists`);
      queryClient.invalidateQueries({ queryKey: ['admin-artists'] });
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Sync failed')),
  });

  const publish = useMutation({
    mutationFn: (a: AdminArtist) =>
      adminArtistsApi.update(a.id, { published: !a.published, expectedUpdatedAt: a.updatedAt }),
    onSuccess: (a) => {
      toast.success(a.published ? `${a.name} is live` : `${a.name} is hidden`);
      queryClient.invalidateQueries({ queryKey: ['admin-artists'] });
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Could not change publishing')),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[240px] flex-1">
          <PageSearchBar
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(1);
            }}
            placeholder="Find an artist by name, alias or slug…"
          />
        </div>
        <select
          className={SELECT_CLASS}
          value={status}
          aria-label="Filter"
          onChange={(e) => {
            setStatus(e.target.value as Status);
            setPage(1);
          }}
        >
          <option value="all">All artists</option>
          <option value="published">Published</option>
          <option value="hidden">Hidden</option>
          <option value="verified">Verified</option>
          <option value="claimed">Claimed</option>
          <option value="missingPhoto">Missing photo</option>
        </select>
        {canManage ? (
          <>
            <Button variant="outline" onClick={() => sync.mutate()} disabled={sync.isPending}>
              <RefreshCw className={`mr-2 h-4 w-4 ${sync.isPending ? 'animate-spin' : ''}`} /> Sync releases
            </Button>
            <Button onClick={onCreate}>
              <Plus className="mr-2 h-4 w-4" /> Add artist
            </Button>
          </>
        ) : null}
      </div>

      {list.isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : list.isError ? (
        <p className="py-10 text-center text-muted-foreground">{getErrorMessage(list.error, 'Could not load artists')}</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Artist</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Photo</TableHead>
                  <TableHead>Links</TableHead>
                  <TableHead>Songs</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data?.items.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <div className="font-medium">
                        {a.name}
                        {a.verified.status ? <span className="ml-1 text-blue-400" title="Verified">✔</span> : null}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        /{a.slug} · {SOURCE_LABEL[a.source]}
                        {a.pendingChange?.name ? ` · name change requested` : ''}
                      </div>
                    </TableCell>
                    <TableCell className="space-x-1 whitespace-nowrap">
                      <Pill tone={a.published ? 'published' : 'hidden'}>{a.published ? 'Published' : 'Hidden'}</Pill>
                      {a.published && !a.indexable ? <Pill tone="pending">Not indexed</Pill> : null}
                      {a.ownerUserIds.length ? <Pill tone="approved">Claimed</Pill> : null}
                    </TableCell>
                    <TableCell>{a.photo ? 'Yes' : <span className="text-muted-foreground">Missing</span>}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {Object.keys(a.links).join(', ') || 'None'}
                    </TableCell>
                    <TableCell>{a.songCount}</TableCell>
                    <TableCell className="space-x-2 whitespace-nowrap text-right">
                      {a.published ? (
                        <a
                          className="inline-flex h-9 items-center rounded-md px-3 text-sm hover:bg-accent"
                          href={`/artists/${a.slug}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View
                        </a>
                      ) : null}
                      {canManage ? (
                        <Button variant="outline" size="sm" disabled={publish.isPending} onClick={() => publish.mutate(a)}>
                          {a.published ? 'Hide' : 'Publish'}
                        </Button>
                      ) : null}
                      <Button size="sm" onClick={() => onEdit(a)}>
                        {canManage ? 'Edit' : 'Open'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {!list.data?.items.length ? (
            <p className="py-10 text-center text-muted-foreground">No artists match these filters.</p>
          ) : null}
          <Pager page={page} limit={25} total={list.data?.total ?? 0} onPage={setPage} />
        </>
      )}
    </div>
  );
}
