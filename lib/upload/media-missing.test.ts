import { beforeEach, describe, expect, it, vi } from 'vitest';
import { uploadReleaseFileToS3 } from '@/lib/upload/chunk-uploader';
import { buildDraftPayload } from '@/lib/releases/build-draft-payload';
import { applyUploadApiErrors } from '@/lib/upload-api-errors';
import {
  AUDIO_STEP,
  COVER_ART_STEP,
  clearMissingMedia,
  getMissingMediaFields,
  mediaFieldStep,
} from './media-missing';

vi.mock('@/lib/upload/chunk-uploader', () => ({ uploadReleaseFileToS3: vi.fn() }));

const DEAD_COVER = 'tracks/u1/coverart/Song-ca-dead.jpg';
const deadAudio = (i: number) => `tracks/u1/audio/Track_${i + 1}-ad-dead.wav`;

function mediaMissing(fields: string[]) {
  // Shape of an axios error, as the API client rejects with.
  return {
    isAxiosError: true,
    response: {
      status: 400,
      data: {
        code: 'MEDIA_MISSING',
        message: 'missing',
        errors: fields.map((field) => ({ field, message: `${field} is missing on our servers.` })),
      },
    },
  };
}

/** Minimal react-hook-form stand-in backed by a plain object. */
function fakeForm(values: Record<string, any>) {
  const state = structuredClone(values);
  return {
    state,
    getValues: ((name?: string) => (name ? state[name] : state)) as any,
    setValue: ((name: string, value: unknown) => {
      state[name] = value;
    }) as any,
  };
}

function baseForm(format: 'single' | 'album', n: number) {
  const file = new File([new Uint8Array([1])], 'x.wav', { type: 'audio/wav' });
  const audioFiles = Array.from({ length: n }, (_, i) => ({
    id: `af${i + 1}`,
    file,
    fileName: `track-${i + 1}.wav`,
    path: deadAudio(i),
    replacedPath: `tracks/u1/audio/older-${i}.wav`,
    playbackUrl: 'https://signed',
    size: 1,
    duration: 180,
    hash: 'h',
    fingerprint: 'f',
  }));
  return {
    title: 'Song',
    artistName: 'Test Artist',
    cosmosArtistId: 'c-1',
    format,
    releaseType: format,
    releaseDate: '2026-12-30',
    labelName: 'KratoLib',
    primaryGenre: 'Pop',
    secondaryGenre: 'Indian Pop',
    mood: 'Calm',
    language: 'Hindi',
    writers: ['Writer One'],
    composers: ['Composer One'],
    previewClipStartTime: '0:30',
    distributionTerritories: ['Worldwide'],
    audioConsent: true,
    coverArtConsent: true,
    ...(format === 'single' ? { audioFile: { ...audioFiles[0] }, audioFileName: 'track-1.wav' } : {}),
    audioFiles,
    tracks: Array.from({ length: n }, (_, i) => ({
      id: `t${i + 1}`,
      title: `Track ${i + 1}`,
      audioFileId: `af${i + 1}`,
      primaryGenre: 'Pop',
      secondaryGenre: 'Indian Pop',
      mood: 'Calm',
    })),
    coverArt: {
      file: new File([new Uint8Array([1])], 'c.jpg', { type: 'image/jpeg' }),
      fileName: 'c.jpg',
      path: DEAD_COVER,
      storageKey: DEAD_COVER,
      url: DEAD_COVER,
      replacedPath: 'tracks/u1/coverart/older.jpg',
      size: 1,
      dimensions: { width: 3000, height: 3000 },
      format: 'jpeg',
    },
    coverArtPreview: 'https://signed-preview',
    coverArtValidationStatus: 'approved',
    coverArtValidationIssues: [{ message: 'x' }],
    mandatoryChecks: { rightsAuthorization: true, ownershipConfirmation: true },
  };
}

beforeEach(() => vi.mocked(uploadReleaseFileToS3).mockReset());

describe('getMissingMediaFields / mediaFieldStep', () => {
  it('reads only MEDIA_MISSING media fields', () => {
    expect(getMissingMediaFields(mediaMissing(['coverArt', 'tracks.2.audioFile', 'title']))).toEqual([
      'coverArt',
      'tracks.2.audioFile',
    ]);
    expect(getMissingMediaFields({ response: { data: { code: 'OTHER', errors: [{ field: 'coverArt' }] } } })).toEqual([]);
    expect(getMissingMediaFields(new Error('network'))).toEqual([]);
  });

  it('sends audio to step 2 and cover to step 4', () => {
    expect(mediaFieldStep('tracks.3.audioFile')).toBe(AUDIO_STEP);
    expect(mediaFieldStep('audioFile')).toBe(AUDIO_STEP);
    expect(mediaFieldStep('coverArt')).toBe(COVER_ART_STEP);
    expect(AUDIO_STEP).toBe(2);
    expect(COVER_ART_STEP).toBe(4);
  });

  it('applyUploadApiErrors shows per-track audio errors on the audio field and targets step 2', () => {
    const setError = vi.fn();
    const audioOnly = applyUploadApiErrors(mediaMissing(['tracks.1.audioFile']), setError);
    expect(audioOnly.targetStep).toBe(2);
    expect(setError).toHaveBeenCalledWith('audioFile', expect.objectContaining({ type: 'server' }));

    const coverOnly = applyUploadApiErrors(mediaMissing(['coverArt']), vi.fn());
    expect(coverOnly.targetStep).toBe(4);
  });
});

describe('clearMissingMedia', () => {
  it('cover: clears path, storageKey, url, file, replacedPath, preview and validation', () => {
    const f = fakeForm(baseForm('single', 1));
    clearMissingMedia(['coverArt'], f.getValues, f.setValue);
    expect(f.state.coverArt).toBeNull();
    expect(f.state.coverArtPreview).toBe('');
    expect(f.state.coverArtValidationStatus).toBe('');
    expect(f.state.coverArtValidationIssues).toEqual([]);
    // audio untouched
    expect(f.state.audioFiles[0].path).toBe(deadAudio(0));
  });

  it('single: clears root audioFile AND the matching audioFiles[] entry', () => {
    const f = fakeForm(baseForm('single', 1));
    clearMissingMedia(['tracks.0.audioFile'], f.getValues, f.setValue);
    expect(f.state.audioFile).toBeNull();
    expect(f.state.audioFileName).toBe('');
    expect(f.state.audioFiles[0]).toEqual({ id: 'af1', fileName: 'track-1.wav' });
    expect(JSON.stringify(f.state)).not.toContain(deadAudio(0));
  });

  it('album: clears only the named tracks, keeps the slot (id) so "Replace" still works', () => {
    const f = fakeForm(baseForm('album', 4));
    clearMissingMedia(['tracks.1.audioFile', 'tracks.3.audioFile'], f.getValues, f.setValue);
    expect(f.state.audioFiles[1]).toEqual({ id: 'af2', fileName: 'track-2.wav' });
    expect(f.state.audioFiles[3]).toEqual({ id: 'af4', fileName: 'track-4.wav' });
    expect(f.state.audioFiles[0].path).toBe(deadAudio(0));
    expect(f.state.audioFiles[2].path).toBe(deadAudio(2));
    expect(JSON.stringify(f.state)).not.toContain(deadAudio(1));
    expect(JSON.stringify(f.state)).not.toContain(deadAudio(3));
  });

  it('after clearing, the next submit can no longer send the dead keys', async () => {
    for (const [format, fields] of [
      ['single', ['coverArt', 'tracks.0.audioFile']],
      ['album', ['tracks.1.audioFile']],
    ] as const) {
      const f = fakeForm(baseForm(format, format === 'single' ? 1 : 3));
      clearMissingMedia([...fields], f.getValues, f.setValue);
      await expect(buildDraftPayload(f.state as any, 't')).rejects.toThrow(/missing/i);
      expect(uploadReleaseFileToS3).not.toHaveBeenCalled();
    }
  });

  it('after clearing and picking the files again, the submit really uploads again and saves the NEW keys', async () => {
    const f = fakeForm(baseForm('single', 1));
    clearMissingMedia(['coverArt', 'tracks.0.audioFile'], f.getValues, f.setValue);

    // User picks the files again; the upload has not finished yet, so only `file` is set.
    const newWav = new File([new Uint8Array([7])], 'again.wav', { type: 'audio/wav' });
    const newJpg = new File([new Uint8Array([7])], 'again.jpg', { type: 'image/jpeg' });
    f.state.audioFile = { id: 'af1', file: newWav, fileName: 'again.wav', size: 1 };
    f.state.audioFiles = [{ ...f.state.audioFile }];
    f.state.coverArt = { file: newJpg, fileName: 'again.jpg', size: 1, dimensions: { width: 3000, height: 3000 }, format: 'jpeg' };

    vi.mocked(uploadReleaseFileToS3).mockImplementation(async (_file, type) => ({
      path: type === 'audio' ? 'tracks/u1/audio/again-ad-new.wav' : 'tracks/u1/coverart/again-ca-new.jpg',
      status: 'validated',
      metaData: { duration: 180, size: 1 },
    }) as any);

    const { payload } = await buildDraftPayload(f.state as any, 't');
    const body = JSON.stringify(payload);

    const types = vi.mocked(uploadReleaseFileToS3).mock.calls.map((c) => c[1]);
    expect(types).toContain('audio');
    expect(types).toContain('coverart');
    expect(body).toContain('tracks/u1/audio/again-ad-new.wav');
    expect(body).toContain('tracks/u1/coverart/again-ca-new.jpg');
    expect(body).not.toContain(DEAD_COVER);
    expect(body).not.toContain(deadAudio(0));
  });
});
