'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { adminArtistsApi } from '@/lib/api/artists';
import PageLoading from '@/components/dashboard/page-loading';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { canManageArtists, canVerifyArtists, canViewArtists } from '@/lib/permissions';
import type { AdminArtist } from '@/lib/api/artists';
import { RosterArtistsTab } from '@/components/admin/artists/roster-artists-tab';
import { RosterEditTab } from '@/components/admin/artists/roster-edit-tab';
import { RosterSongsTab } from '@/components/admin/artists/roster-songs-tab';
import { RosterClaimsTab } from '@/components/admin/artists/roster-claims-tab';
import { RosterHistoryTab } from '@/components/admin/artists/roster-history-tab';

type Tab = 'artists' | 'edit' | 'songs' | 'claims' | 'history';

/** Artist Roster. The backend checks every permission again; this only hides what can't be used. */
export default function ArtistRosterPage() {
  const router = useRouter();
  const { user } = useAuth();
  const canView = canViewArtists(user);
  const canManage = canManageArtists(user);
  const canVerify = canVerifyArtists(user);
  const [tab, setTab] = useState<Tab>('artists');
  const [selected, setSelected] = useState<AdminArtist | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (user && !canView) router.replace('/dashboard');
  }, [user, canView, router]);

  // How many access requests wait for a decision (shown on the tab).
  const pending = useQuery({
    queryKey: ['admin-artist-claims', 'pending-count'],
    queryFn: () => adminArtistsApi.claims({ status: 'pending', page: 1, limit: 1 }),
    enabled: !!user && canVerify,
    refetchInterval: 60_000,
  });
  const pendingCount = pending.data?.total ?? 0;

  if (!user || !canView) return <PageLoading />;

  const open = (artist: AdminArtist) => {
    setSelected(artist);
    setCreating(false);
    setTab('edit');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font_heading text-2xl font-bold">Artist Roster</h1>
        <p className="mt-1 text-muted-foreground">
          Every public artist page at kratolib.com/artists. Search and edit pages in <b>Artists</b>; approve owners and
          grant the blue tick in <b>Requests &amp; blue tick</b>.
          {selected ? ` Working on: ${selected.name}.` : ''}
        </p>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="artists">Artists</TabsTrigger>
          {selected || creating ? <TabsTrigger value="edit">{creating ? 'New artist' : 'Edit artist'}</TabsTrigger> : null}
          {selected ? <TabsTrigger value="songs">Songs</TabsTrigger> : null}
          {canVerify ? (
            <TabsTrigger value="claims">
              Requests &amp; blue tick
              {pendingCount ? (
                <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{pendingCount}</span>
              ) : null}
            </TabsTrigger>
          ) : null}
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="artists">
          <RosterArtistsTab
            canManage={canManage}
            onEdit={open}
            onCreate={() => {
              setSelected(null);
              setCreating(true);
              setTab('edit');
            }}
          />
        </TabsContent>
        <TabsContent value="edit">
          {selected || creating ? (
            <RosterEditTab
              key={selected?.id ?? 'new'}
              artist={creating ? null : selected}
              canManage={canManage}
              canVerify={canVerify}
              onSaved={(a) => {
                setSelected(a);
                setCreating(false);
              }}
              onDeleted={() => {
                setSelected(null);
                setTab('artists');
              }}
            />
          ) : null}
        </TabsContent>
        <TabsContent value="songs">
          {selected ? <RosterSongsTab artist={selected} canManage={canManage} onSaved={setSelected} /> : null}
        </TabsContent>
        {canVerify ? (
          <TabsContent value="claims">
            <RosterClaimsTab />
          </TabsContent>
        ) : null}
        <TabsContent value="history">
          <RosterHistoryTab artist={selected} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
