import { describe, expect, it } from 'vitest';
import {
  deliveredStoreNames,
  deliveryButtonLabel,
  deliveryHeadline,
  otherConfirmedStores,
} from './listen-on';

describe('deliveredStoreNames', () => {
  it('uses names artists know instead of the distributor’s raw names', () => {
    expect(
      deliveredStoreNames([
        { name: 'Spotify-DDex', key: 'spotify' },
        { name: 'iTunes', key: 'apple-music' },
        { name: 'YouTubeCMS', key: 'youtube-music' },
        { name: 'Amazon IN', key: 'amazon-music' },
        { name: 'KKBOX Taiwan Co Ltd', key: 'kkbox-taiwan-co-ltd' },
      ]),
    ).toEqual(['Spotify', 'Apple Music', 'YouTube', 'Amazon Music', 'KKBOX Taiwan Co Ltd']);
  });

  it('drops duplicates and blanks, and copes with nothing', () => {
    expect(
      deliveredStoreNames([
        { name: 'Spotify-DDex', key: 'spotify' },
        { name: 'Spotify', key: 'spotify' },
        { name: ' ', key: 'unknown' },
      ]),
    ).toEqual(['Spotify']);
    expect(deliveredStoreNames(undefined)).toEqual([]);
  });
});

describe('delivery labels', () => {
  it('says all stores whenever the release was sent everywhere, links or not', () => {
    expect(deliveryButtonLabel('all', true, 0)).toBe('+ All stores');
    expect(deliveryButtonLabel('all', false, 0)).toBe('All stores');
    expect(deliveryButtonLabel('all_except_youtube', false, 5)).toBe('All stores');
    expect(deliveryHeadline('all_except_youtube')).toBe('Sent to all stores except YouTube');
  });

  it('never claims all stores when the scope is unknown or YouTube only', () => {
    expect(deliveryButtonLabel('youtube_only', false, 0)).toBe('YouTube');
    expect(deliveryButtonLabel(null, true, 4)).toBe('+4 more');
    expect(deliveryButtonLabel(undefined, true, 0)).toBeNull();
    expect(deliveryHeadline(null)).toBeNull();
  });

  it('lists confirmed stores not already shown as links', () => {
    expect(
      otherConfirmedStores(
        [
          { name: 'Spotify-DDex', key: 'spotify' },
          { name: 'JioSaavn', key: 'jiosaavn' },
          { name: 'Facebook', key: 'facebook' },
        ],
        [{ key: 'spotify', name: 'Spotify', url: 'https://open.spotify.com/album/a' }],
      ),
    ).toEqual(['JioSaavn', 'Meta']);
  });

  it('hides YouTube once there is a YouTube Music link (matched by store, not name)', () => {
    expect(
      otherConfirmedStores(
        [
          { name: 'YouTubeCMS', key: 'youtube-music' },
          { name: 'Gaana', key: 'gaana' },
        ],
        [{ key: 'youtube-music', name: 'YouTube Music', url: 'https://music.youtube.com/watch?v=abcDEF12345' }],
      ),
    ).toEqual(['Gaana']);
  });
});
