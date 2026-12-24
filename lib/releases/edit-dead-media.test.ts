/**
 * Recovery path for releases whose cover AND audio return 404 in S3:
 * the artist opens Edit, the form must load, and saving must either send
 * fresh uploads or surface MEDIA_MISSING and clear the dead keys.
 * Mirrors the steps app/dashboard/upload/page.tsx runs on edit load and submit.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { put, signed } = vi.hoisted(() => ({ put: vi.fn(), signed: vi.fn() }));

vi.mock('js-cookie', () => ({ default: { get: () => 'token' } }));
vi.mock('@/lib/upload/chunk-uploader', () => ({ uploadReleaseFileToS3: vi.fn() }));
vi.mock('@/lib/api-client', () => ({ default: { put, post: vi.fn(), get: vi.fn() } }));
vi.mock('@/lib/api/s3', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/s3')>()),
  // Presigning never checks existence; the browser then gets 404 on the URL.
  getSignedUrl: signed,
  getDisplayUrl: signed,
}));

import { submitReleaseUpdate } from '@/lib/api/releases';
import { hydrateDraftForm } from './hydrate-draft-form';
import { mapDetailToFlatRelease, mapMongoReleaseToDetail } from './release-document.mapper';
import { releaseToWriteSnapshot } from './pick-changed-draft-fields';
import { attachSignedPlaybackUrl, attachSignedPlaybackUrls } from '@/lib/upload/audio-playback';
import { clearMissingMedia, getMissingMediaFields } from '@/lib/upload/media-missing';
import type { MongoReleaseDocument } from './release.types';

const DEAD_COVER = 'tracks/u1/coverart/Parshwanath_Jinraya-ca-dead.jpg';
const deadAudio = (n: number) => `tracks/u1/audio/Track_${n}-ad-dead.wav`;

function savedRelease(kind: 'single' | 'album'): MongoReleaseDocument {
  const n = kind === 'single' ? 1 : 3;
  return {
    _id: `${kind}-1`,
    title: 'Parshwanath Jinaraya',
    releaseType: kind,
    status: 'Draft',
    labelName: 'KratoLib',
    copyright: '2026 KratoLib',
    publisher: '2026 KratoLib',
    producers: ['2026 KratoLib'],
    recordingYear: 2026,
    releaseDate: '2026-12-30',
    distributionTerritories: ['Worldwide'],
    primaryArtists: [{ name: 'Test Artist', cosmosId: 'c-1' }],
    featuredArtists: [],
    language: 'Hindi',
    primaryGenre: 'Pop',
    secondaryGenre: 'Indian Pop',
    mood: 'Calm',
    writers: ['Writer One'],
    composers: ['Composer One'],
    previewClipStartTime: '0:30',
    coverArt: { url: DEAD_COVER, filename: 'c.jpg', size: 10, dimensions: { width: 3000, height: 3000 }, format: 'jpeg' },
    tracks: Array.from({ length: n }, (_, i) => ({
      _id: `track-${i + 1}`,
      trackOrder: i + 1,
      title: kind === 'single' ? 'Parshwanath Jinaraya' : `Track ${i + 1}`,
      language: 'Hindi',
      primaryGenre: 'Pop',
      secondaryGenre: 'Indian Pop',
      mood: 'Calm',
      isExplicit: false,
      isInstrumental: false,
      writers: ['Writer One'],
      composers: ['Composer One'],
      audioFile: { url: deadAudio(i + 1), filename: `t${i + 1}.wav`, size: 20, duration: 200 },
    })),
  } as MongoReleaseDocument;
}

/** What the wizard does on edit load (getRelease → hydrate → sign media). */
async function loadForEdit(kind: 'single' | 'album') {
  const flat = mapDetailToFlatRelease(mapMongoReleaseToDetail(savedRelease(kind)));
  const values: any = hydrateDraftForm(flat as never);
  const baseline = releaseToWriteSnapshot(flat as never);
  const audioFile = values.audioFile ? await attachSignedPlaybackUrl(values.audioFile) : null;
  const audioFiles = values.audioFiles?.length ? await attachSignedPlaybackUrls(values.audioFiles) : [];
  return {
    values: { ...values, audioFile, audioFiles, mandatoryChecks: { rightsAuthorization: true, ownershipConfirmation: true } },
    baseline,
  };
}

function mediaMissing(fields: string[]) {
  return Object.assign(new Error('Request failed with status code 400'), {
    isAxiosError: true,
    response: {
      status: 400,
      data: {
        code: 'MEDIA_MISSING',
        message: 'missing',
        errors: fields.map((field) => ({ field, message: `${field} missing` })),
      },
    },
  });
}

beforeEach(() => {
  put.mockReset();
  signed.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe.each(['single', 'album'] as const)('Edit a %s whose cover and audio both 404', (kind) => {
  it('loads: hydration keeps the stored keys and signing never throws (even if the sign call fails)', async () => {
    signed.mockRejectedValue(new Error('403'));
    const { values } = await loadForEdit(kind);
    expect(values.coverArt?.path || values.coverArt?.storageKey || values.coverArt?.url).toBe(DEAD_COVER);
    expect(values.audioFiles.map((af: any) => af.path)).toContain(deadAudio(1));
  });

  it('save without replacing → server MEDIA_MISSING → every dead key is cleared from the form', async () => {
    signed.mockResolvedValue('https://bucket.s3.amazonaws.com/signed-but-404');
    const { values, baseline } = await loadForEdit(kind);
    const edited = { ...values, title: 'Parshwanath Jinaraya (Live)' };
    const fields = ['coverArt', ...edited.tracks.map((_: unknown, i: number) => `tracks.${i}.audioFile`)];
    put.mockRejectedValueOnce(mediaMissing(fields));

    const error = await submitReleaseUpdate('r1', edited, { baseline }).catch((e) => e);
    expect(put).toHaveBeenCalledTimes(1);

    // page.tsx catch block
    const state: any = { ...edited };
    clearMissingMedia(getMissingMediaFields(error), ((k: string) => state[k]) as never, ((k: string, v: unknown) => {
      state[k] = v;
    }) as never);
    const serialized = JSON.stringify(state);
    expect(serialized).not.toContain(DEAD_COVER);
    for (let i = 1; i <= edited.tracks.length; i += 1) expect(serialized).not.toContain(deadAudio(i));
  });

  it('save after replacing cover and every audio → PUT carries only the new keys', async () => {
    signed.mockResolvedValue('https://bucket.s3.amazonaws.com/signed-but-404');
    const { values, baseline } = await loadForEdit(kind);
    put.mockResolvedValueOnce({ data: { _id: 'r1', title: 't', status: 'Draft' } });

    // Same shape the cover / audio steps set after a select-time upload.
    const file = new File([new Uint8Array([1])], 'x', { type: 'audio/wav' });
    const audioFiles = values.audioFiles.map((af: any, i: number) => ({
      ...af,
      file,
      path: `tracks/u1/audio/new-${i + 1}.wav`,
      replacedPath: af.path,
    }));
    const edited = {
      ...values,
      audioFiles,
      ...(kind === 'single' ? { audioFile: { ...audioFiles[0] } } : {}),
      coverArt: {
        file: new File([new Uint8Array([1])], 'c.jpg', { type: 'image/jpeg' }),
        fileName: 'c.jpg',
        size: 1,
        dimensions: { width: 3000, height: 3000 },
        format: 'jpeg',
        path: 'tracks/u1/coverart/new.jpg',
        storageKey: 'tracks/u1/coverart/new.jpg',
        replacedPath: DEAD_COVER,
      },
    };

    await submitReleaseUpdate('r1', edited, { baseline });

    const body = JSON.stringify(put.mock.calls[0][1]);
    expect(body).toContain('tracks/u1/coverart/new.jpg');
    expect(body).not.toContain(DEAD_COVER);
    for (let i = 1; i <= audioFiles.length; i += 1) {
      expect(body).toContain(`tracks/u1/audio/new-${i}.wav`);
      expect(body).not.toContain(deadAudio(i));
    }
  });
});
