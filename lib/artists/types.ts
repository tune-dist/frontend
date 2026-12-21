/** Mirrors backend/src/modules/artists/interfaces/public-artist.interface.ts */

export type ArtistPhotoFrom = 'uploaded' | 'spotify' | 'instagram';

export interface ArtistPhoto {
  url: string;
  width: number;
  height: number;
  /** uploaded: ours. spotify / instagram: the platform's image, shown whole, never cropped or overlaid. */
  from: ArtistPhotoFrom;
}

export interface ArtistCard {
  slug: string;
  name: string;
  subtitle: string;
  roles: string[];
  genre?: string;
  aliases: string[];
  photo: ArtistPhoto | null;
  verified: boolean;
  dj: boolean;
  featured: boolean;
  spotifyMonthlyListeners?: number;
}

export type ArtistLinkPlatform =
  | 'spotify'
  | 'appleMusic'
  | 'youtube'
  | 'instagram'
  | 'facebook'
  | 'x'
  | 'website';

export interface ArtistLink {
  platform: ArtistLinkPlatform;
  label: string;
  url: string;
  handle?: string;
}

export interface ArtistSong {
  id: string;
  title: string;
  version?: string;
  label?: string;
  releaseDate?: string;
  coverUrl?: string;
  credit: string;
  withArtists: string[];
  listenLinks: Array<{ key: string; name: string; url: string }>;
}

export interface ArtistDistributionGroup {
  provider: string;
  service: string;
  intro: string;
  labels: Array<{ name: string; titles: string[]; more: boolean }>;
}

export interface ArtistDetail extends ArtistCard {
  bio?: string;
  links: ArtistLink[];
  spotifyId?: string;
  youtubeChannelId?: string;
  topSongs: ArtistSong[];
  recordings: Array<{ title: string; releaseDate?: string }>;
  distribution: ArtistDistributionGroup[];
  collaborators: ArtistCard[];
  similar: ArtistCard[];
  claimable: boolean;
  indexable: boolean;
  updatedAt: string;
}

export const ARTIST_ROLES = [
  'Artist',
  'Singer',
  'DJ & Producer',
  'Composer',
  'Music Producer',
  'Lyricist / Writer',
  'Author',
  'Arranger',
  'Actor',
] as const;

/** The server's 403 code when managing or editing a page needs a paid plan. */
export const ARTIST_PLAN_REQUIRED_CODE = 'ARTIST_PLAN_REQUIRED';

/** What the signed-in user can do with a page credited on their own releases. */
export type OwnReleasePageStatus = 'available' | 'yours' | 'owned' | 'needs_request' | 'pending';

export interface OwnReleasePages {
  paid: boolean;
  ownsPage: boolean;
  pages: Array<{ id: string; slug: string; name: string; published: boolean; status: OwnReleasePageStatus }>;
}
