'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Loader2, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { adminArtistsApi, type AdminArtist, type AdminArtistInput, type ArtistLinksInput } from '@/lib/api/artists';
import { ARTIST_ROLES } from '@/lib/artists/types';
import { getErrorMessage } from '@/lib/get-error-message';
import { PHOTO_SOURCE_LABEL } from '@/lib/artists/photo-upload';
import { formatDate, Pill, SOURCE_LABEL } from './roster-shared';

const LINK_FIELDS: Array<{ key: keyof ArtistLinksInput; label: string; placeholder: string }> = [
  { key: 'spotify', label: 'Spotify artist link', placeholder: 'https://open.spotify.com/artist/…' },
  { key: 'appleMusic', label: 'Apple Music link', placeholder: 'https://music.apple.com/in/artist/…/123' },
  { key: 'youtube', label: 'YouTube channel link', placeholder: 'https://www.youtube.com/channel/UC…' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://www.instagram.com/handle' },
  { key: 'facebook', label: 'Facebook', placeholder: 'https://www.facebook.com/…' },
  { key: 'x', label: 'X (Twitter)', placeholder: 'https://x.com/handle' },
  { key: 'website', label: 'Website', placeholder: 'https://…' },
];

type FormState = {
  name: string;
  slug: string;
  aliases: string;
  roles: string[];
  genre: string;
  bio: string;
  listeners: string;
  featured: boolean;
  links: Record<string, string>;
};

const toForm = (a?: AdminArtist | null): FormState => ({
  name: a?.name ?? '',
  slug: a?.slug ?? '',
  aliases: (a?.aliases ?? []).join(', '),
  roles: a?.roles ?? [],
  genre: a?.genre ?? '',
  bio: a?.bio ?? '',
  listeners: a?.stats.spotifyMonthlyListeners ? String(a.stats.spotifyMonthlyListeners) : '',
  featured: a?.featured ?? false,
  links: Object.fromEntries(LINK_FIELDS.map((f) => [f.key, a?.links[f.key]?.url ?? ''])),
});

/** Only what changed is sent, so concurrent edits to other fields are not overwritten. */
function diff(form: FormState, artist: AdminArtist | null): AdminArtistInput {
  const base = toForm(artist);
  const input: AdminArtistInput = {};
  if (form.name.trim() !== base.name) input.name = form.name.trim();
  if (artist && form.slug.trim() !== base.slug) input.slug = form.slug.trim();
  if (!artist && form.slug.trim()) input.slug = form.slug.trim();
  if (form.aliases !== base.aliases) {
    input.aliases = form.aliases.split(',').map((s) => s.trim()).filter(Boolean);
  }
  if (form.roles.join('|') !== base.roles.join('|')) input.roles = form.roles;
  if (form.genre !== base.genre) input.genre = form.genre.trim();
  if (form.bio !== base.bio) input.bio = form.bio.trim();
  if (form.featured !== base.featured) input.featured = form.featured;
  if (form.listeners !== base.listeners) {
    const n = Number(form.listeners.replace(/[,\s]/g, ''));
    if (Number.isInteger(n) && n >= 0) input.stats = { spotifyMonthlyListeners: n };
  }
  const links: ArtistLinksInput = {};
  for (const f of LINK_FIELDS) {
    if ((form.links[f.key] ?? '') !== (base.links[f.key] ?? '')) links[f.key] = form.links[f.key].trim();
  }
  if (Object.keys(links).length) input.links = links;
  return input;
}

export function RosterEditTab({
  artist,
  canManage,
  canVerify,
  onSaved,
  onDeleted,
}: {
  artist: AdminArtist | null;
  canManage: boolean;
  canVerify: boolean;
  onSaved: (artist: AdminArtist) => void;
  onDeleted: () => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(() => toForm(artist));
  useEffect(() => setForm(toForm(artist)), [artist]);
  const isNew = !artist;
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const done = (a: AdminArtist, message: string) => {
    toast.success(message);
    queryClient.invalidateQueries({ queryKey: ['admin-artists'] });
    onSaved(a);
  };
  const fail = (fallback: string) => (e: unknown) => toast.error(getErrorMessage(e, fallback));

  const save = useMutation({
    mutationFn: () => {
      const input = diff(form, artist);
      if (isNew) return adminArtistsApi.create(input);
      if (!Object.keys(input).length) return Promise.resolve(artist!);
      return adminArtistsApi.update(artist!.id, { ...input, expectedUpdatedAt: artist!.updatedAt });
    },
    onSuccess: (a) => done(a, isNew ? `${a.name} added (hidden until published)` : 'Saved'),
    onError: fail('Could not save'),
  });
  const publish = useMutation({
    mutationFn: () => adminArtistsApi.update(artist!.id, { published: !artist!.published, expectedUpdatedAt: artist!.updatedAt }),
    onSuccess: (a) => done(a, a.published ? 'Published' : 'Hidden'),
    onError: fail('Could not change publishing'),
  });
  const verify = useMutation({
    mutationFn: (verified: boolean) => adminArtistsApi.setVerified(artist!.id, verified),
    onSuccess: (a) => done(a, a.verified.status ? 'Blue tick granted' : 'Blue tick removed'),
    onError: fail('Could not change the tick'),
  });
  const pendingName = useMutation({
    mutationFn: (approve: boolean) =>
      adminArtistsApi.update(artist!.id, { approvePendingName: approve, expectedUpdatedAt: artist!.updatedAt }),
    onSuccess: (a) => done(a, 'Name request handled'),
    onError: fail('Could not handle the name request'),
  });
  const photo = useMutation({
    mutationFn: (file: File) => adminArtistsApi.setPhoto(artist!.id, file),
    onSuccess: (a) => done(a, 'Photo updated'),
    onError: fail('Photo upload failed'),
  });
  const removePhoto = useMutation({
    mutationFn: () => adminArtistsApi.removePhoto(artist!.id),
    onSuccess: (a) => done(a, a.photo ? 'Back to the default photo' : 'Photo removed: the page shows initials'),
    onError: fail('Could not reset the photo'),
  });
  const remove = useMutation({
    mutationFn: () => adminArtistsApi.remove(artist!.id),
    onSuccess: () => {
      toast.success('Artist removed');
      queryClient.invalidateQueries({ queryKey: ['admin-artists'] });
      onDeleted();
    },
    onError: fail('Could not remove the artist'),
  });

  const readOnly = !canManage;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.name.trim()) return toast.error('Name is required');
          save.mutate();
        }}
      >
        <fieldset disabled={readOnly || save.isPending} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ar-name">Artist name</Label>
              <Input id="ar-name" value={form.name} maxLength={100} onChange={(e) => set('name', e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="ar-slug">Page address</Label>
              <Input
                id="ar-slug"
                value={form.slug}
                placeholder={isNew ? 'from the name' : ''}
                maxLength={80}
                onChange={(e) => set('slug', e.target.value.toLowerCase())}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                kratolib.com/artists/{form.slug || '…'}
                {!isNew && form.slug !== artist?.slug ? ' · the old address will redirect here' : ''}
              </p>
            </div>
          </div>
          <div>
            <Label htmlFor="ar-aliases">Also known as (comma separated)</Label>
            <Input id="ar-aliases" value={form.aliases} onChange={(e) => set('aliases', e.target.value)} />
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Type (choose all that apply)</legend>
            <div className="flex flex-wrap gap-2">
              {ARTIST_ROLES.map((role) => (
                <label key={role} className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={form.roles.includes(role)}
                    onChange={(e) =>
                      set('roles', e.target.checked ? [...form.roles, role] : form.roles.filter((r) => r !== role))
                    }
                  />
                  {role}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ar-genre">Genre</Label>
              <Input id="ar-genre" value={form.genre} maxLength={60} placeholder="Gujarati Folk, Devotional…" onChange={(e) => set('genre', e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ar-listeners">Spotify monthly listeners</Label>
              <Input id="ar-listeners" inputMode="numeric" value={form.listeners} onChange={(e) => set('listeners', e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="ar-bio">Biography (plain text)</Label>
            <Textarea id="ar-bio" rows={5} maxLength={2000} value={form.bio} onChange={(e) => set('bio', e.target.value)} />
            <p className="mt-1 text-xs text-muted-foreground">{form.bio.length}/2000</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {LINK_FIELDS.map((f) => (
              <div key={f.key}>
                <Label htmlFor={`ar-${f.key}`}>{f.label}</Label>
                <Input
                  id={`ar-${f.key}`}
                  value={form.links[f.key] ?? ''}
                  placeholder={f.placeholder}
                  maxLength={300}
                  onChange={(e) => set('links', { ...form.links, [f.key]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={form.featured} onCheckedChange={(v) => set('featured', v)} /> Show in Featured on the
            directory
          </label>
        </fieldset>
        {canManage ? (
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {isNew ? 'Add artist' : 'Save changes'}
            </Button>
            {!isNew ? (
              <Button type="button" variant="outline" disabled={publish.isPending} onClick={() => publish.mutate()}>
                {artist!.published ? 'Hide page' : 'Publish page'}
              </Button>
            ) : null}
          </div>
        ) : null}
      </form>

      {artist ? (
        <aside className="space-y-4">
          <div className="rounded-lg border p-4">
            <p className="mb-3 text-sm font-medium">Photo</p>
            {artist.photo?.url ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={artist.photo.url}
                  alt=""
                  referrerPolicy="no-referrer"
                  className={`aspect-square w-full rounded-lg ${artist.photo.source === 'uploaded' ? 'object-cover' : 'bg-black object-contain'}`}
                />
                <p className="mb-3 mt-1 text-xs text-muted-foreground">{PHOTO_SOURCE_LABEL[artist.photo.source]}</p>
              </>
            ) : (
              <p className="mb-3 text-sm text-muted-foreground">
                No photo yet. The page shows initials until a photo is uploaded or the Spotify image is found.
              </p>
            )}
            {canManage ? (
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex h-9 cursor-pointer items-center rounded-md border px-3 text-sm">
                  <Upload className="mr-2 h-4 w-4" /> {photo.isPending ? 'Uploading…' : 'Upload square photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    disabled={photo.isPending}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) photo.mutate(file);
                    }}
                  />
                </label>
                {artist.hasUploadedPhoto ? (
                  <Button variant="ghost" size="sm" onClick={() => removePhoto.mutate()} disabled={removePhoto.isPending}>
                    Reset to default
                  </Button>
                ) : null}
              </div>
            ) : null}
            <p className="mt-2 text-xs text-muted-foreground">JPG, PNG or WebP, at least 300×300. Cropped square and sent as WebP up to 2 MB; EXIF is stripped.
              {artist.defaultPhoto ? ' Reset to default goes back to the Spotify image.' : ''}</p>
          </div>

          <div className="space-y-2 rounded-lg border p-4 text-sm">
            <div className="flex items-center justify-between">
              <span>Status</span>
              <Pill tone={artist.published ? 'published' : 'hidden'}>{artist.published ? 'Published' : 'Hidden'}</Pill>
            </div>
            <div className="flex items-center justify-between">
              <span>In search engines</span>
              <span>{artist.indexable ? 'Yes' : 'No (thin or hidden page)'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Source</span>
              <span>{SOURCE_LABEL[artist.source]}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Songs</span>
              <span>{artist.songCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Owners</span>
              <span>{artist.ownerUserIds.length || 'Unclaimed'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Updated</span>
              <span>{formatDate(artist.updatedAt, true)}</span>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium">Blue tick</span>
              <Switch
                checked={artist.verified.status}
                disabled={!canVerify || verify.isPending || (!artist.verified.status && !artist.ownerUserIds.length)}
                onCheckedChange={(v) => verify.mutate(v)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {!canVerify
                ? 'Needs the Verify Artists & Claims permission.'
                : artist.ownerUserIds.length
                  ? 'The page has an owner. Grant the tick once the team has verified them. Every change is recorded.'
                  : 'Only a page with an owner can get the tick. It is removed when the last owner is removed.'}
            </p>
          </div>

          {artist.pendingChange?.name ? (
            <div className="space-y-2 rounded-lg border border-amber-300/40 p-4 text-sm">
              <p>
                Owner asked to rename to <b>{artist.pendingChange.name}</b> ({formatDate(artist.pendingChange.requestedAt)}).
              </p>
              {canManage ? (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => pendingName.mutate(true)} disabled={pendingName.isPending}>
                    Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => pendingName.mutate(false)} disabled={pendingName.isPending}>
                    Discard
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {canManage ? (
            <Button
              variant="destructive"
              className="w-full"
              disabled={remove.isPending}
              onClick={() => {
                if (window.confirm(`Remove ${artist.name}? The page and its history link are deleted; songs stay.`)) remove.mutate();
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Remove artist
            </Button>
          ) : null}
        </aside>
      ) : null}
    </div>
  );
}
