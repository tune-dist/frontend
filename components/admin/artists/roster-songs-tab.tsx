'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { adminArtistsApi, type AdminArtist } from '@/lib/api/artists';
import { getErrorMessage } from '@/lib/get-error-message';
import { formatDate } from './roster-shared';

const MAX_PINS = 4;

export function RosterSongsTab({
  artist,
  canManage,
  onSaved,
}: {
  artist: AdminArtist;
  canManage: boolean;
  onSaved: (artist: AdminArtist) => void;
}) {
  const queryClient = useQueryClient();
  const songs = useQuery({ queryKey: ['admin-artist-songs', artist.id], queryFn: () => adminArtistsApi.songs(artist.id) });
  const [pins, setPins] = useState<string[]>(artist.topSongIds);
  useEffect(() => setPins(artist.topSongIds), [artist.topSongIds]);

  const save = useMutation({
    mutationFn: () => adminArtistsApi.pin(artist.id, pins),
    onSuccess: (a) => {
      toast.success('Top songs saved');
      queryClient.invalidateQueries({ queryKey: ['admin-artists'] });
      onSaved(a);
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Could not save top songs')),
  });

  const toggle = (id: string) =>
    setPins((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX_PINS ? p : [...p, id]));
  const changed = pins.join() !== artist.topSongIds.join();

  if (songs.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Pin up to {MAX_PINS} songs for the top of {artist.name}&apos;s page, in order. The rest follow by release date.
          Play buttons appear only where we have a verified store link.
        </p>
        {canManage ? (
          <Button onClick={() => save.mutate()} disabled={!changed || save.isPending}>
            Save top songs
          </Button>
        ) : null}
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Pin</TableHead>
              <TableHead>Song</TableHead>
              <TableHead>Label</TableHead>
              <TableHead>Released</TableHead>
              <TableHead>Credit</TableHead>
              <TableHead>Store links</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {songs.data?.map((s) => {
              const at = pins.indexOf(s.id);
              return (
                <TableRow key={s.id}>
                  <TableCell>
                    <input
                      type="checkbox"
                      aria-label={`Pin ${s.title}`}
                      checked={at >= 0}
                      disabled={!canManage || (at < 0 && pins.length >= MAX_PINS)}
                      onChange={() => toggle(s.id)}
                    />
                    {at >= 0 ? <span className="ml-2 text-xs font-semibold">#{at + 1}</span> : null}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">
                      {s.title}
                      {s.version ? ` (${s.version})` : ''}
                    </div>
                    <div className="text-xs text-muted-foreground">{s.artistNames.join(', ')}</div>
                  </TableCell>
                  <TableCell>{s.label ?? '—'}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(s.releaseDate)}</TableCell>
                  <TableCell className="text-xs">{s.credit}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {s.listenLinks.map((l) => l.name).join(', ') || 'None'}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {!songs.data?.length ? <p className="py-10 text-center text-muted-foreground">No songs credited to this artist yet.</p> : null}
    </div>
  );
}
