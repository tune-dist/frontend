import { AxiosError } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import {
  artistProfileRequiredMessage,
  findArtistsMissingProfiles,
  hasLinkedOrRequestedProfile,
} from './artist-profile-required';
import { applyUploadApiErrors } from '../upload-api-errors';

const SPOTIFY_ID = '1dfeR4HaWDbWqFHLkxsg1d';

describe('Step 1: main artists need a Spotify/Apple profile or "request new"', () => {
  // Same cases as backend artist-profile-required.util.spec.ts, so the two rules stay in step.
  it.each([
    ['rich Spotify profile', { spotifyProfile: { id: SPOTIFY_ID, name: 'A', url: `https://open.spotify.com/artist/${SPOTIFY_ID}` } }],
    ['Spotify URL', { spotifyProfile: `https://open.spotify.com/artist/${SPOTIFY_ID}` }],
    ['Apple URL', { appleMusicProfile: { url: 'https://music.apple.com/in/artist/x/123456' } }],
    ['Apple id', { appleMusicProfile: { appleId: '123456', name: 'A' } }],
    ['request new Spotify', { spotifyProfile: 'new' }],
    ['request new Apple', { appleMusicProfile: 'new' }],
    ['already registered', { cosmosArtistId: 'abc' }],
  ])('accepts %s', (_label, artist) => {
    expect(hasLinkedOrRequestedProfile(artist)).toBe(true);
  });

  it.each([
    ['no profiles', {}],
    ['sentinel "no"', { spotifyProfile: 'no', appleMusicProfile: 'no' }],
    ['empty strings', { spotifyProfile: '', appleMusicProfile: '' }],
    ['unparseable text', { spotifyProfile: 'my band', appleMusicProfile: { id: 'abc' } }],
  ])('rejects %s', (_label, artist) => {
    expect(hasLinkedOrRequestedProfile(artist)).toBe(false);
  });

  it('reports the main artist and extra artist rows by form field', () => {
    expect(
      findArtistsMissingProfiles({
        artistName: 'Main',
        artists: [
          { name: 'Linked', spotifyProfile: { id: SPOTIFY_ID } },
          { name: 'Bare' },
          { name: '  ' },
        ],
      }),
    ).toEqual([
      { field: 'artistName', name: 'Main' },
      { field: 'artists.1.name', name: 'Bare' },
    ]);
  });

  it('passes when every main artist is linked or requested', () => {
    expect(
      findArtistsMissingProfiles({
        artistName: 'Main',
        spotifyProfile: 'new',
        artists: [{ name: 'Guest', cosmosArtistId: 'c1' }],
      }),
    ).toEqual([]);
  });
});

describe('server ARTIST_PROFILE_REQUIRED goes back to Step 1', () => {
  it('maps the artistName field error to step 1', () => {
    const error = new AxiosError('Bad Request', '400', undefined, undefined, {
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: {} as never,
      data: {
        statusCode: 400,
        code: 'ARTIST_PROFILE_REQUIRED',
        message: artistProfileRequiredMessage('Main'),
        errors: [{ field: 'artistName', message: artistProfileRequiredMessage('Main') }],
      },
    });
    const setError = vi.fn();
    const result = applyUploadApiErrors(error, setError);
    expect(result.targetStep).toBe(1);
    expect(setError).toHaveBeenCalledWith('artistName', {
      type: 'server',
      message: artistProfileRequiredMessage('Main'),
    });
  });
});
