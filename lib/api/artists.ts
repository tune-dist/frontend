import apiClient from '../api-client';
import type { ArtistCard, ArtistPhotoFrom, OwnReleasePages } from '@/lib/artists/types';
import { prepareArtistPhoto } from '@/lib/artists/photo-upload';

/** The photo the page shows now (staff and owner views). */
export interface ManagedArtistPhoto {
  url: string;
  width: number;
  height: number;
  source: ArtistPhotoFrom;
}

// ---------- shared ----------

export interface UploadTicket {
  key: string;
  uploadUrl: string;
  expiresIn: number;
}

/** PUT a file to a presigned S3 URL (Content-Type and size are part of the signature). */
export async function putToSignedUrl(ticket: UploadTicket, file: File): Promise<void> {
  const res = await fetch(ticket.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  if (!res.ok) throw new Error('Upload failed. Please try again.');
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ---------- public ----------

export type ClaimRelation = 'artist' | 'manager' | 'label';

export const publicArtistsApi = {
  search: async (q: string): Promise<ArtistCard[]> =>
    (await apiClient.get<ArtistCard[]>('/artists', { params: { q } })).data,


  uploadClaimProof: async (file: File): Promise<string> => {
    const ticket = (
      await apiClient.post<UploadTicket>('/artists/claims/proof-upload-url', {
        contentType: file.type,
        size: file.size,
      })
    ).data;
    await putToSignedUrl(ticket, file);
    return ticket.key;
  },

  claim: async (
    slug: string,
    input: { relation: ClaimRelation; proofKeys: string[]; evidenceLinks?: string[]; note?: string },
  ) => (await apiClient.post(`/artists/${encodeURIComponent(slug)}/claims`, input)).data,
};

// ---------- owner (/me/artists) ----------

export interface ArtistLinksInput {
  spotify?: string;
  appleMusic?: string;
  youtube?: string;
  instagram?: string;
  facebook?: string;
  x?: string;
  website?: string;
}

export interface OwnerArtist {
  id: string;
  slug: string;
  name: string;
  roles: string[];
  genre?: string;
  bio?: string;
  photo: ManagedArtistPhoto | null;
  hasUploadedPhoto: boolean;
  defaultPhoto: { url: string; source: ArtistPhotoFrom } | null;
  links: Record<string, { url: string; verifiedAt?: string }>;
  verified: { status: boolean; at?: string };
  published: boolean;
  pendingChange?: { name?: string; requestedAt?: string };
}

export interface ClaimItem {
  id: string;
  artist: { id: string; slug: string; name: string } | null;
  userId: string;
  user?: { name: string; email: string };
  relation: ClaimRelation;
  /** request: asked with proof. own_release: linked automatically from the user's released music. */
  origin: 'request' | 'own_release';
  status: 'pending' | 'approved' | 'rejected' | 'revoked';
  proofCount: number;
  evidenceLinks: string[];
  note?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt?: string;
}

async function uploadPhoto(base: string, original: File) {
  const file = await prepareArtistPhoto(original);
  const ticket = (
    await apiClient.post<UploadTicket>(`${base}/photo-upload-url`, { contentType: file.type, size: file.size })
  ).data;
  await putToSignedUrl(ticket, file);
  return ticket.key;
}

export const myArtistsApi = {
  list: async (): Promise<OwnerArtist[]> => (await apiClient.get<OwnerArtist[]>('/me/artists')).data,
  claims: async (): Promise<ClaimItem[]> => (await apiClient.get<ClaimItem[]>('/me/artists/claims')).data,
  ownReleases: async (): Promise<OwnReleasePages> => (await apiClient.get<OwnReleasePages>('/me/artists/own-releases')).data,
  takeOwnership: async (id: string): Promise<OwnerArtist> =>
    (await apiClient.post<OwnerArtist>(`/me/artists/${id}/take-ownership`)).data,
  update: async (
    id: string,
    input: { name?: string; bio?: string; roles?: string[]; genre?: string; links?: ArtistLinksInput },
  ): Promise<OwnerArtist> => (await apiClient.patch<OwnerArtist>(`/me/artists/${id}`, input)).data,
  setPhoto: async (id: string, file: File): Promise<OwnerArtist> => {
    const key = await uploadPhoto(`/me/artists/${id}`, file);
    return (await apiClient.post<OwnerArtist>(`/me/artists/${id}/photo`, { key })).data;
  },
  /** Remove the uploaded photo: the page goes back to the Spotify image, else initials. */
  resetPhoto: async (id: string): Promise<OwnerArtist> =>
    (await apiClient.delete<OwnerArtist>(`/me/artists/${id}/photo`)).data,
};

// ---------- admin ----------

export interface AdminArtist {
  id: string;
  slug: string;
  previousSlugs: string[];
  name: string;
  aliases: string[];
  roles: string[];
  genre?: string;
  bio?: string;
  photo: ManagedArtistPhoto | null;
  hasUploadedPhoto: boolean;
  defaultPhoto: { url: string; source: ArtistPhotoFrom } | null;
  links: Record<string, { url: string; verifiedAt?: string }>;
  spotifyIds: string[];
  appleIds: string[];
  youtubeChannelId?: string;
  stats: { spotifyMonthlyListeners?: number; spotifyFollowers?: number };
  source: 'managed' | 'self_service' | 'both';
  verified: { status: boolean; at?: string; by?: string };
  ownerUserIds: string[];
  featured: boolean;
  published: boolean;
  indexable: boolean;
  topSongIds: string[];
  pendingChange?: { name?: string; requestedBy?: string; requestedAt?: string };
  songCount: number;
  labels: string[];
  latestReleaseDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminSong {
  id: string;
  title: string;
  version?: string;
  label?: string;
  releaseDate?: string;
  distribution: 'managed' | 'self_service';
  credit: string;
  artistNames: string[];
  coverUrl?: string;
  listenLinks: Array<{ key: string; name: string; url: string }>;
  fromRelease: boolean;
}

export interface ArtistChangeItem {
  id: string;
  artistId: string;
  actorId?: string;
  actorType: 'admin' | 'owner' | 'system';
  action: string;
  fields: string[];
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  note?: string;
  createdAt?: string;
}

export interface AdminArtistFilters {
  q?: string;
  published?: boolean;
  verified?: boolean;
  claimed?: boolean;
  missingPhoto?: boolean;
  page?: number;
  limit?: number;
}

export interface AdminArtistInput {
  name?: string;
  slug?: string;
  aliases?: string[];
  roles?: string[];
  genre?: string;
  bio?: string;
  links?: ArtistLinksInput;
  stats?: { spotifyMonthlyListeners?: number; spotifyFollowers?: number };
  featured?: boolean;
  published?: boolean;
  expectedUpdatedAt?: string;
  approvePendingName?: boolean;
}

export const adminArtistsApi = {
  list: async (filters: AdminArtistFilters): Promise<Page<AdminArtist>> =>
    (await apiClient.get<Page<AdminArtist>>('/admin/artists', { params: filters })).data,
  get: async (id: string): Promise<AdminArtist> => (await apiClient.get<AdminArtist>(`/admin/artists/${id}`)).data,
  create: async (input: AdminArtistInput): Promise<AdminArtist> =>
    (await apiClient.post<AdminArtist>('/admin/artists', input)).data,
  update: async (id: string, input: AdminArtistInput): Promise<AdminArtist> =>
    (await apiClient.patch<AdminArtist>(`/admin/artists/${id}`, input)).data,
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/admin/artists/${id}`);
  },
  setPhoto: async (id: string, file: File): Promise<AdminArtist> => {
    const key = await uploadPhoto(`/admin/artists/${id}`, file);
    return (await apiClient.post<AdminArtist>(`/admin/artists/${id}/photo`, { key })).data;
  },
  removePhoto: async (id: string): Promise<AdminArtist> =>
    (await apiClient.delete<AdminArtist>(`/admin/artists/${id}/photo`)).data,
  songs: async (id: string): Promise<AdminSong[]> =>
    (await apiClient.get<AdminSong[]>(`/admin/artists/${id}/songs`)).data,
  pin: async (id: string, songIds: string[]): Promise<AdminArtist> =>
    (await apiClient.put<AdminArtist>(`/admin/artists/${id}/top-songs`, { songIds })).data,
  setVerified: async (id: string, verified: boolean, note?: string): Promise<AdminArtist> =>
    (await apiClient.patch<AdminArtist>(`/admin/artists/${id}/verification`, { verified, note })).data,
  history: async (params: { artistId?: string; page?: number; limit?: number }): Promise<Page<ArtistChangeItem>> =>
    (await apiClient.get<Page<ArtistChangeItem>>('/admin/artists/history', { params })).data,
  sync: async (): Promise<{ releases: number; songs: number; artistsCreated: number; songsRemoved: number; skipped?: string }> =>
    (await apiClient.post('/admin/artists/sync')).data,

  claims: async (params: { status?: string; artistId?: string; page?: number; limit?: number }): Promise<Page<ClaimItem>> =>
    (await apiClient.get<Page<ClaimItem>>('/admin/artist-claims', { params })).data,
  claimProofs: async (id: string): Promise<string[]> =>
    (await apiClient.get<{ urls: string[] }>(`/admin/artist-claims/${id}/proofs`)).data.urls,
  reviewClaim: async (id: string, action: 'approve' | 'reject' | 'revoke', note?: string): Promise<ClaimItem> =>
    (await apiClient.post<ClaimItem>(`/admin/artist-claims/${id}/${action}`, { note })).data,
};
