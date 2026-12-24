/**
 * Step 1 check: every main artist not yet registered for distribution needs
 * a Spotify or Apple Music profile, or "request new profiles". The server
 * enforces the same rule (ARTIST_PROFILE_REQUIRED); this catches it before
 * the artist reaches the last step.
 *
 * Mirrors backend cosmos-artist.util (buildCosmosAddPayload +
 * hasResolvableSpotifyOrApple), applied to the same refs the submit payload
 * sends (buildProfilesFromFlatFields).
 */
import { toAppleMusicPlatformRef, toPlatformRef } from './platform-ref.util';

export const ARTIST_PROFILE_REQUIRED_CODE = 'ARTIST_PROFILE_REQUIRED';

const SENTINELS = new Set(['yes', 'no', 'new']);

export function artistProfileRequiredMessage(name: string): string {
  return `Link a Spotify or Apple Music profile for "${name}", or request new profiles before saving.`;
}

function isNewSentinel(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().toLowerCase() === 'new';
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return ['id', 'spotify_id', 'appleId', 'apple_id'].some(
      (key) => typeof record[key] === 'string' && (record[key] as string).trim().toLowerCase() === 'new',
    );
  }
  return false;
}

function spotifyId(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.toLowerCase() === 'new') return 'new';
    const match = value.match(/\/artist\/([a-zA-Z0-9]+)/);
    if (match) return match[1];
    return /^[a-zA-Z0-9]{15,}$/.test(trimmed) ? trimmed : '';
  }
  if (typeof value === 'object') {
    const record = value as { id?: string; spotify_id?: string; url?: string };
    if (typeof record.spotify_id === 'string' && record.spotify_id) return record.spotify_id.trim();
    if (record.id && record.id.trim().toLowerCase() === 'new') return 'new';
    if (record.id && /^[a-zA-Z0-9]+$/.test(record.id)) return record.id;
    if (record.url) return spotifyId(record.url);
  }
  return '';
}

function appleId(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.toLowerCase() === 'new') return 'new';
    const match = value.match(/\/artist\/[^/]+\/(\d+)/);
    if (match) return match[1];
    return /^\d+$/.test(trimmed) ? trimmed : '';
  }
  if (typeof value === 'object') {
    const record = value as { id?: string; appleId?: string; apple_id?: string; url?: string };
    if (typeof record.apple_id === 'string' && record.apple_id) return record.apple_id.trim();
    if (typeof record.appleId === 'string' && record.appleId) return record.appleId.trim();
    if (record.id && record.id.trim().toLowerCase() === 'new') return 'new';
    if (record.id && /^\d+$/.test(record.id)) return record.id;
    if (record.url) return appleId(record.url);
  }
  return '';
}

/** True when the server can register this artist (or it is already registered). */
export function hasLinkedOrRequestedProfile(artist: {
  cosmosArtistId?: string | null;
  spotifyProfile?: unknown;
  appleMusicProfile?: unknown;
}): boolean {
  if (artist.cosmosArtistId?.trim()) return true;
  const spotifyRef = toPlatformRef(artist.spotifyProfile);
  const appleRef = toAppleMusicPlatformRef(artist.appleMusicProfile);
  const spotify = isNewSentinel(spotifyRef) ? 'new' : spotifyId(spotifyRef);
  const apple = isNewSentinel(appleRef) ? 'new' : appleId(appleRef);
  if (spotify.toLowerCase() === 'new' || apple.toLowerCase() === 'new') return true;
  if (spotify && !SENTINELS.has(spotify.toLowerCase()) && /^[a-zA-Z0-9]{10,}$/.test(spotify)) return true;
  return Boolean(apple && !SENTINELS.has(apple.toLowerCase()));
}

type FormArtist = {
  name?: string;
  cosmosArtistId?: string | null;
  spotifyProfile?: unknown;
  appleMusicProfile?: unknown;
};

export type ArtistProfileProblem = {
  /** Form field to mark: the main artist input, or the extra artist row. */
  field: 'artistName' | `artists.${number}.name`;
  name: string;
};

/** Main artist (root fields) and extra main artists (`artists[]`) missing a profile. */
export function findArtistsMissingProfiles(form: {
  artistName?: string;
  cosmosArtistId?: string | null;
  spotifyProfile?: unknown;
  appleMusicProfile?: unknown;
  artists?: FormArtist[];
}): ArtistProfileProblem[] {
  const problems: ArtistProfileProblem[] = [];
  const mainName = form.artistName?.trim();
  if (mainName && !hasLinkedOrRequestedProfile(form)) {
    problems.push({ field: 'artistName', name: mainName });
  }
  (form.artists || []).forEach((artist, index) => {
    const name = artist.name?.trim();
    if (name && !hasLinkedOrRequestedProfile(artist)) {
      problems.push({ field: `artists.${index}.name`, name });
    }
  });
  return problems;
}
