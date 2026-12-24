/**
 * A failed, timed-out or ambiguous release save must never delete S3 files the
 * form still references (incident Dec 2026: retries saved dead keys).
 *
 * `bucket` stands in for S3. The fake `/chunk_files/abandon` deletes from it the
 * way the old backend did, so any client call to it here would show up as a
 * missing file.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const bucket = new Set<string>();
const calls: Array<{ method: string; url: string; body?: any }> = [];
let postBehaviour: Array<'ok' | '400' | 'network-after-save'> = [];
let putBehaviour: Array<'ok' | '400' | 'timeout-after-save'> = [];
const savedBodies: any[] = [];

vi.mock('js-cookie', () => ({ default: { get: () => 'token' } }));
vi.mock('@/lib/upload/chunk-uploader', () => ({ uploadReleaseFileToS3: vi.fn() }));
vi.mock('@/lib/api-client', () => {
  const fail400 = () =>
    Object.assign(new Error('Request failed with status code 400'), {
      response: { status: 400, data: { message: 'Validation failed' } },
    });
  const post = vi.fn(async (url: string, body: any) => {
    calls.push({ method: 'POST', url, body });
    if (url === '/chunk_files/abandon') {
      for (const key of body.keys) bucket.delete(key);
      return { data: { deleted: body.keys.length } };
    }
    if (url === '/releases') {
      const mode = postBehaviour.shift() ?? 'ok';
      if (mode === '400') throw fail400();
      savedBodies.push(body);
      if (mode === 'network-after-save') {
        throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
      }
      return { data: { _id: 'r1', title: 'Song', status: 'Draft' } };
    }
    throw new Error(`unexpected POST ${url}`);
  });
  const put = vi.fn(async (url: string, body: any) => {
    calls.push({ method: 'PUT', url, body });
    const mode = putBehaviour.shift() ?? 'ok';
    if (mode === '400') throw fail400();
    savedBodies.push(body);
    if (mode === 'timeout-after-save') {
      throw Object.assign(new Error('timeout of 0ms exceeded'), { code: 'ECONNABORTED' });
    }
    return { data: { _id: 'r1', title: 'Song', status: 'Draft' } };
  });
  return { default: { post, put, get: vi.fn() } };
});

import { buildCreateReleaseData, submitNewRelease, submitReleaseUpdate } from '@/lib/api/releases';
import { draftRequestToWriteSnapshot } from '@/lib/releases';

type Format = 'single' | 'ep' | 'album';
const TRACK_COUNT: Record<Format, number> = { single: 1, ep: 3, album: 6 };

const coverKey = (tag = 'a') => `tracks/u1/coverart/Parshwanath_Jinraya-ca-${tag}.jpg`;
const audioKey = (i: number, tag = 'a') => `tracks/u1/audio/Track_${i + 1}-ad-${tag}.wav`;

const wav = () => new File([new Uint8Array([1, 2, 3])], 'song.wav', { type: 'audio/wav' });
const jpg = () => new File([new Uint8Array([1, 2, 3])], 'cover.jpg', { type: 'image/jpeg' });

/**
 * Form state right after files were picked: select-time upload already put
 * them in S3, so each has BOTH `file` and `path` (or, for a hydrated edit form,
 * only `path`).
 */
function form(format: Format, opts: { withFiles?: boolean; tag?: string } = {}) {
  const { withFiles = true, tag = 'a' } = opts;
  const n = TRACK_COUNT[format];
  const audioFiles = Array.from({ length: n }, (_, i) => ({
    id: `af${i + 1}`,
    ...(withFiles ? { file: wav() } : {}),
    fileName: `track-${i + 1}.wav`,
    path: audioKey(i, tag),
    size: 3,
    duration: 180,
  }));
  const tracks = Array.from({ length: n }, (_, i) => ({
    id: `t${i + 1}`,
    title: format === 'single' ? 'Parshwanath Jinaraya' : `Track ${i + 1}`,
    audioFileId: `af${i + 1}`,
    primaryGenre: 'Pop',
    secondaryGenre: 'Indian Pop',
    mood: 'Calm',
  }));
  return {
    title: 'Parshwanath Jinaraya',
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
    ...(format === 'single' ? { audioFile: { ...audioFiles[0] } } : {}),
    audioFiles,
    tracks,
    coverArt: {
      ...(withFiles ? { file: jpg() } : {}),
      fileName: 'cover.jpg',
      path: coverKey(tag),
      storageKey: coverKey(tag),
      size: 3,
      dimensions: { width: 3000, height: 3000 },
      format: 'jpeg',
    },
    mandatoryChecks: { rightsAuthorization: true, ownershipConfirmation: true },
  } as any;
}

function keysOf(f: any): string[] {
  return [f.coverArt.path, ...f.audioFiles.map((af: any) => af.path)];
}

function seed(f: any) {
  for (const key of keysOf(f)) bucket.add(key);
}

function expectAllExist(f: any) {
  for (const key of keysOf(f)) expect(bucket.has(key), `${key} must still exist`).toBe(true);
}

function lastSaved() {
  return JSON.stringify(savedBodies.at(-1));
}

beforeEach(() => {
  bucket.clear();
  calls.length = 0;
  savedBodies.length = 0;
  postBehaviour = [];
  putBehaviour = [];
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

const FORMATS: Format[] = ['single', 'ep', 'album'];

describe.each(FORMATS)('create %s', (format) => {
  it('400, then a retry with the same form succeeds: files still exist and are the ones saved', async () => {
    const f = form(format);
    seed(f);
    postBehaviour = ['400', 'ok'];

    await expect(submitNewRelease(f)).rejects.toThrow();
    await submitNewRelease(f); // the wizard does not reset the form on error

    expectAllExist(f);
    for (const key of keysOf(f)) expect(lastSaved()).toContain(key);
    expect(calls.some((c) => c.url === '/chunk_files/abandon')).toBe(false);
  });

  it('POST saved on the server but the client got a network error: files still exist', async () => {
    const f = form(format);
    seed(f);
    postBehaviour = ['network-after-save'];

    await expect(submitNewRelease(f)).rejects.toThrow('Network Error');

    expect(savedBodies).toHaveLength(1);
    expectAllExist(f);
  });

  it('error after a successful POST (onMediaUploaded throws): files still exist', async () => {
    const f = form(format);
    seed(f);
    postBehaviour = ['ok'];

    await expect(
      submitNewRelease(f, {
        onMediaUploaded: () => {
          throw new Error('setValue blew up');
        },
      }),
    ).rejects.toThrow('setValue blew up');

    expect(savedBodies).toHaveLength(1);
    expectAllExist(f);
  });

  it('a client-side build error (before any POST) deletes nothing', async () => {
    const f = form(format);
    seed(f);
    f.coverArt = null; // buildDraftPayload throws "Cover art is missing"

    await expect(submitNewRelease(f)).rejects.toThrow(/Cover art is missing/);

    expect(calls).toHaveLength(0);
    for (const af of f.audioFiles) expect(bucket.has(af.path)).toBe(true);
  });
});

describe.each(FORMATS)('edit %s', (format) => {
  async function baselineFor(saved: any) {
    const built = await buildCreateReleaseData(saved, 't');
    return draftRequestToWriteSnapshot(built.payload);
  }

  /** Saved release (hydrated: paths only) + the same form after replacing track 1 audio and the cover. */
  async function replaceScenario() {
    const saved = form(format, { withFiles: false, tag: 'old' });
    seed(saved);
    const baseline = await baselineFor(saved);

    const edit = form(format, { withFiles: false, tag: 'old' });
    const newAudio = audioKey(0, 'new');
    const newCover = coverKey('new');
    edit.audioFiles[0] = { ...edit.audioFiles[0], file: wav(), path: newAudio, replacedPath: audioKey(0, 'old') };
    if (format === 'single') edit.audioFile = { ...edit.audioFiles[0] };
    edit.coverArt = { ...edit.coverArt, file: jpg(), path: newCover, storageKey: newCover, replacedPath: coverKey('old') };
    bucket.add(newAudio); // select-time upload
    bucket.add(newCover);
    return { saved, baseline, edit, newAudio, newCover };
  }

  it('PUT fails, then the retry succeeds: the new files still exist and are saved', async () => {
    const { baseline, edit, newAudio, newCover } = await replaceScenario();
    putBehaviour = ['400', 'ok'];

    await expect(submitReleaseUpdate('r1', edit, { baseline })).rejects.toThrow();
    await submitReleaseUpdate('r1', edit, { baseline });

    expect(bucket.has(newAudio)).toBe(true);
    expect(bucket.has(newCover)).toBe(true);
    expect(lastSaved()).toContain(newAudio);
    expect(lastSaved()).toContain(newCover);
  });

  it('PUT saved but the client timed out: new AND old files still exist (server owns deletion)', async () => {
    const { baseline, edit, newAudio } = await replaceScenario();
    putBehaviour = ['timeout-after-save'];

    await expect(submitReleaseUpdate('r1', edit, { baseline })).rejects.toThrow();

    expect(bucket.has(newAudio)).toBe(true);
    expect(bucket.has(audioKey(0, 'old'))).toBe(true);
  });

  it('a successful replace makes no client-side delete call (the server deletes the old file after saving)', async () => {
    const { baseline, edit } = await replaceScenario();
    await submitReleaseUpdate('r1', edit, { baseline });
    expect(calls.filter((c) => c.url === '/chunk_files/abandon')).toEqual([]);
    expect(bucket.has(audioKey(0, 'old'))).toBe(true);
  });

  it('saving with no changes deletes nothing and sends no PUT', async () => {
    const saved = form(format, { withFiles: true, tag: 'old' });
    seed(saved);
    const baseline = await baselineFor(saved);

    await submitReleaseUpdate('r1', saved, { baseline });

    expect(calls).toEqual([]);
    expectAllExist(saved);
  });
});
