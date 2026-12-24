import { beforeEach, describe, expect, it, vi } from 'vitest';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api-client', () => ({ default: { post } }));

import * as uploadSession from './upload-session';
import {
  collectSnapshotStorageKeys,
  createUploadSession,
  recordUploadedKey,
} from './upload-session';

const savedCover = 'tracks/user/coverart/Ram Aayenge Afro House-ca.png';
const savedAudio =
  'tracks/user/audio/Ram_Aayenge_Afro_House-ad-0d1f1871.wav';
const newCover = 'tracks/user/coverart/Ram_Aayenge_Afro_House-ca-new.png';
const newAudio = 'tracks/user/audio/Ram_Aayenge_Afro_House-ad-new.wav';

beforeEach(() => post.mockReset());

describe('upload session (bookkeeping only, never deletes)', () => {
  it('no longer exports any failed-save or after-save delete helper', () => {
    // These deleted files the form still used, so a retry saved dead keys.
    expect(uploadSession).not.toHaveProperty('abandonUploadSession');
    expect(uploadSession).not.toHaveProperty('finalizeUploadSession');
    expect(uploadSession).not.toHaveProperty('keysToDeleteOnFailedSave');
    expect(uploadSession).not.toHaveProperty('keysToDeleteAfterSuccessfulSave');
  });

  it('records new and replaced keys without calling the API', () => {
    const session = createUploadSession();
    recordUploadedKey(session, newCover, savedCover);
    recordUploadedKey(session, newAudio, savedAudio);

    expect(session.newKeys).toEqual([newCover, newAudio]);
    expect(session.supersededKeys).toEqual([savedCover, savedAudio]);
    expect(post).not.toHaveBeenCalled();
  });

  it('ignores a re-upload that reuses the saved key', () => {
    const session = createUploadSession();
    recordUploadedKey(session, savedCover, savedCover);
    expect(session.newKeys).toEqual([]);
    expect(session.supersededKeys).toEqual([]);
  });

  it('reads cover and track paths from a release snapshot', () => {
    expect(
      collectSnapshotStorageKeys({
        coverArt: { url: savedCover },
        tracks: [{ audioFile: { url: savedAudio } }],
      }),
    ).toEqual([savedCover, savedAudio]);
  });
});
