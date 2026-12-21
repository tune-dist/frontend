'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Loader2, Lock, Upload } from 'lucide-react';
import PageLoading from '@/components/dashboard/page-loading';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { useUI } from '@/contexts/UIContext';
import { myArtistsApi, type ArtistLinksInput, type OwnerArtist } from '@/lib/api/artists';
import { ARTIST_PLAN_REQUIRED_CODE, ARTIST_ROLES, type OwnReleasePages } from '@/lib/artists/types';
import { getErrorMessage } from '@/lib/get-error-message';
import { PHOTO_SOURCE_LABEL } from '@/lib/artists/photo-upload';
import { canUseOwnArtistPage } from '@/lib/permissions';

const LINKS: Array<{ key: keyof ArtistLinksInput; label: string }> = [
  { key: 'spotify', label: 'Spotify artist link' },
  { key: 'appleMusic', label: 'Apple Music link' },
  { key: 'youtube', label: 'YouTube channel link' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'x', label: 'X (Twitter)' },
  { key: 'website', label: 'Website' },
];

const STATUS: Record<string, string> = {
  pending: 'Waiting for review',
  approved: 'Approved',
  rejected: 'Not approved',
  revoked: 'Access removed',
};

const isPlanError = (e: unknown) =>
  (e as { response?: { data?: { code?: string } } })?.response?.data?.code === ARTIST_PLAN_REQUIRED_CODE;

/** locked: the owner's plan ended. The page stays public; editing waits for a plan. */
function OwnerEditor({ artist, locked, onNeedPlan }: { artist: OwnerArtist; locked: boolean; onNeedPlan: () => void }) {
  const queryClient = useQueryClient();
  const initial = () => ({
    name: artist.name,
    bio: artist.bio ?? '',
    genre: artist.genre ?? '',
    roles: artist.roles,
    links: Object.fromEntries(LINKS.map((l) => [l.key, artist.links[l.key]?.url ?? ''])) as Record<string, string>,
  });
  const [form, setForm] = useState(initial);
  useEffect(() => setForm(initial()), [artist]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['my-artists'] });
  const save = useMutation({
    mutationFn: () => {
      const links: ArtistLinksInput = {};
      for (const l of LINKS) if (form.links[l.key] !== (artist.links[l.key]?.url ?? '')) links[l.key] = form.links[l.key].trim();
      return myArtistsApi.update(artist.id, {
        ...(form.name.trim() !== artist.name ? { name: form.name.trim() } : {}),
        ...(form.bio !== (artist.bio ?? '') ? { bio: form.bio.trim() } : {}),
        ...(form.genre !== (artist.genre ?? '') ? { genre: form.genre.trim() } : {}),
        ...(form.roles.join('|') !== artist.roles.join('|') ? { roles: form.roles } : {}),
        ...(Object.keys(links).length ? { links } : {}),
      });
    },
    onSuccess: () => {
      toast.success('Saved. The public page updates within a minute.');
      refresh();
    },
    onError: (e) => (isPlanError(e) ? onNeedPlan() : toast.error(getErrorMessage(e, 'Could not save'))),
  });
  const photo = useMutation({
    mutationFn: (file: File) => myArtistsApi.setPhoto(artist.id, file),
    onSuccess: () => {
      toast.success('Photo updated');
      refresh();
    },
    onError: (e) => (isPlanError(e) ? onNeedPlan() : toast.error(getErrorMessage(e, 'Photo upload failed'))),
  });
  const resetPhoto = useMutation({
    mutationFn: () => myArtistsApi.resetPhoto(artist.id),
    onSuccess: () => {
      toast.success('Back to the default photo');
      refresh();
    },
    onError: (e) => (isPlanError(e) ? onNeedPlan() : toast.error(getErrorMessage(e, 'Could not reset the photo'))),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {artist.name}
          {artist.verified.status ? <span className="ml-2 text-blue-400" title="Verified">✔</span> : null}
        </CardTitle>
        <CardDescription>
          {artist.published ? (
            <Link className="text-primary hover:underline" href={`/artists/${artist.slug}`} target="_blank">
              kratolib.com/artists/{artist.slug}
            </Link>
          ) : (
            'This page is not public yet. The KratoLib team publishes it after review.'
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {locked ? (
          <button
            type="button"
            onClick={onNeedPlan}
            className="mb-6 flex w-full items-center gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-left text-sm"
          >
            <Lock className="h-5 w-5 shrink-0 text-amber-400" />
            <span>
              <b>Editing is locked.</b> Your page stays public, but you need an active plan to change it.{' '}
              <span className="text-primary underline">Buy a plan</span>
            </span>
          </button>
        ) : null}
        <form
          className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-3">
            {artist.photo?.url ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={artist.photo.url}
                  alt=""
                  referrerPolicy="no-referrer"
                  className={`aspect-square w-full rounded-lg ${artist.photo.source === 'uploaded' ? 'object-cover' : 'bg-black object-contain'}`}
                />
                <p className="text-xs text-muted-foreground">{PHOTO_SOURCE_LABEL[artist.photo.source]}</p>
              </>
            ) : (
              <div className="grid aspect-square w-full place-items-center rounded-lg bg-muted text-sm text-muted-foreground">No photo</div>
            )}
            <label
              className={`inline-flex h-9 items-center rounded-md border px-3 text-sm ${locked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
              onClick={(e) => {
                if (locked) {
                  e.preventDefault();
                  onNeedPlan();
                }
              }}
            >
              <Upload className="mr-2 h-4 w-4" /> {photo.isPending ? 'Uploading…' : 'Change photo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={photo.isPending || locked}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) photo.mutate(file);
                }}
              />
            </label>
            {artist.hasUploadedPhoto ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={resetPhoto.isPending || locked}
                onClick={() => resetPhoto.mutate()}
              >
                Reset to default
              </Button>
            ) : null}
            <p className="text-xs text-muted-foreground">
              At least 300×300, up to 2 MB. We crop it square. No text or logos on the photo.
              {artist.hasUploadedPhoto
                ? artist.defaultPhoto
                  ? ' Reset goes back to your Spotify image.'
                  : ' Reset shows your initials.'
                : ' Until you upload one, your page uses your Spotify image.'}
            </p>
          </div>
          <fieldset className="space-y-4" disabled={save.isPending || locked}>
            <div>
              <Label htmlFor="ow-name">Artist name</Label>
              <Input id="ow-name" value={form.name} maxLength={100} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <p className="mt-1 text-xs text-muted-foreground">
                {artist.pendingChange?.name
                  ? `Name change to "${artist.pendingChange.name}" is waiting for the KratoLib team.`
                  : 'A new name is checked by the KratoLib team before it goes live.'}
              </p>
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Type</legend>
              <div className="flex flex-wrap gap-2">
                {ARTIST_ROLES.map((role) => (
                  <label key={role} className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm">
                    <input
                      type="checkbox"
                      checked={form.roles.includes(role)}
                      onChange={(e) =>
                        setForm({ ...form, roles: e.target.checked ? [...form.roles, role] : form.roles.filter((r) => r !== role) })
                      }
                    />
                    {role}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <Label htmlFor="ow-genre">Genre</Label>
              <Input id="ow-genre" value={form.genre} maxLength={60} onChange={(e) => setForm({ ...form, genre: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="ow-bio">Biography</Label>
              <Textarea id="ow-bio" rows={6} maxLength={2000} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
              <p className="mt-1 text-xs text-muted-foreground">{form.bio.length}/2000 · plain text</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {LINKS.map((l) => (
                <div key={l.key}>
                  <Label htmlFor={`ow-${l.key}`}>{l.label}</Label>
                  <Input
                    id={`ow-${l.key}`}
                    value={form.links[l.key]}
                    maxLength={300}
                    placeholder="https://…"
                    onChange={(e) => setForm({ ...form, links: { ...form.links, [l.key]: e.target.value } })}
                  />
                </div>
              ))}
            </div>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save changes
            </Button>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}

const PAGE_STATUS: Record<OwnReleasePages['pages'][number]['status'], string> = {
  available: 'No one manages this page yet',
  yours: 'You manage this page',
  owned: 'Managed by another account',
  needs_request: 'Needs a request with proof',
  pending: 'Your request is waiting for review',
};

/** Pages from the user's own released music: pick the one page this account manages. */
function OwnReleasePagesCard({ data, onNeedPlan }: { data: OwnReleasePages; onNeedPlan: () => void }) {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<string | null>(null);
  const take = useMutation({
    mutationFn: (id: string) => myArtistsApi.takeOwnership(id),
    onSuccess: (artist) => {
      toast.success(`You now manage ${artist.name}`);
      setConfirming(null);
      queryClient.invalidateQueries({ queryKey: ['my-artists'] });
      queryClient.invalidateQueries({ queryKey: ['my-artist-own-releases'] });
      queryClient.invalidateQueries({ queryKey: ['my-artist-claims'] });
    },
    onError: (e) => (isPlanError(e) ? onNeedPlan() : toast.error(getErrorMessage(e, 'Could not take this page'))),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Artist pages from your releases</CardTitle>
        <CardDescription>
          Every artist on your released music gets a public page. Each account can manage <b>one</b> of them. Other
          artists can create their own KratoLib account, buy any plan and request access to their page.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {data.pages.length ? (
          data.pages.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3 last:border-0">
              <div>
                <div className="font-medium">
                  {p.published ? (
                    <Link className="hover:underline" href={`/artists/${p.slug}`} target="_blank">
                      {p.name}
                    </Link>
                  ) : (
                    p.name
                  )}
                </div>
                <div className="text-xs text-muted-foreground">{PAGE_STATUS[p.status]}</div>
              </div>
              {p.status === 'available' && !data.ownsPage ? (
                confirming === p.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">One page per account. Only the KratoLib team can change it later.</span>
                    <Button size="sm" variant="outline" onClick={() => setConfirming(null)} disabled={take.isPending}>
                      Cancel
                    </Button>
                    <Button size="sm" onClick={() => take.mutate(p.id)} disabled={take.isPending}>
                      {take.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Confirm
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" onClick={() => (data.paid ? setConfirming(p.id) : onNeedPlan())}>
                    {data.paid ? null : <Lock className="mr-2 h-4 w-4" />}
                    Make this my artist page
                  </Button>
                )
              ) : null}
              {p.status === 'needs_request' && p.published && !data.ownsPage ? (
                <Button size="sm" variant="outline" onClick={() => (data.paid ? window.open(`/artists/${p.slug}#claim`, '_blank') : onNeedPlan())}>
                  Request access
                </Button>
              ) : null}
            </div>
          ))
        ) : (
          <p className="text-muted-foreground">
            Your artist page appears here after your first release goes live.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/** The page this account manages, the pages from its releases, and its requests. */
export default function MyArtistPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { openUpgradeModal } = useUI();
  // Staff manage every page from the Artist Roster, not here.
  const allowed = !!user && canUseOwnArtistPage(user);
  useEffect(() => {
    if (user && !allowed) router.replace('/dashboard/admin/artists');
  }, [user, allowed, router]);
  const pages = useQuery({ queryKey: ['my-artists'], queryFn: myArtistsApi.list, enabled: allowed });
  const own = useQuery({ queryKey: ['my-artist-own-releases'], queryFn: myArtistsApi.ownReleases, enabled: allowed });
  const claims = useQuery({ queryKey: ['my-artist-claims'], queryFn: myArtistsApi.claims, enabled: allowed });
  const paid = own.data?.paid ?? false;

  // Without a paid plan the page is view-only: offer the plan as soon as it opens.
  const [offered, setOffered] = useState(false);
  useEffect(() => {
    if (own.data && !own.data.paid && !offered) {
      setOffered(true);
      openUpgradeModal();
    }
  }, [own.data, offered, openUpgradeModal]);

  if (!allowed || pages.isLoading || own.isLoading) return <PageLoading />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font_heading text-2xl font-bold">Artist Page</h1>
        <p className="mt-1 text-muted-foreground">Your official page on kratolib.com/artists: photo, biography and links.</p>
      </div>

      {!paid ? (
        <button
          type="button"
          onClick={openUpgradeModal}
          className="flex w-full items-center gap-3 rounded-lg border border-primary/40 bg-primary/10 p-4 text-left text-sm"
        >
          <Lock className="h-5 w-5 shrink-0 text-primary" />
          <span>
            <b>Managing an artist page is part of every paid plan.</b> Your pages stay public on KratoLib; buy any plan to
            manage one. <span className="text-primary underline">See plans</span>
          </span>
        </button>
      ) : null}

      {pages.data?.map((a) => <OwnerEditor key={a.id} artist={a} locked={!paid} onNeedPlan={openUpgradeModal} />)}

      {own.data && !pages.data?.length ? <OwnReleasePagesCard data={own.data} onNeedPlan={openUpgradeModal} /> : null}

      {!pages.data?.length && paid ? (
        <p className="text-sm text-muted-foreground">
          Not on your releases? Find the page in the{' '}
          <Link className="text-primary hover:underline" href="/artists" target="_blank">
            artist directory
          </Link>{' '}
          and choose <b>Request profile access</b>. The KratoLib team reviews every request.
        </p>
      ) : null}

      {claims.data?.length ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Your requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {claims.data.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-0">
                <span>{c.artist?.name ?? 'Artist'}</span>
                <span className="text-muted-foreground">
                  {c.origin === 'own_release' && c.status === 'approved' ? 'Chosen from your releases' : STATUS[c.status] ?? c.status}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
