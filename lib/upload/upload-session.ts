import apiClient from '@/lib/api-client';
import type { UseFormSetValue } from 'react-hook-form';
import type { UploadFormData } from '@/components/dashboard/upload/upload-form.schema';

/**
 * Keys seen during one submit attempt. Bookkeeping only: the client NEVER
 * deletes S3 files. A failed or timed-out submit used to delete these keys
 * while the form still pointed at them, so the retry saved dead files. The
 * server deletes replaced files itself after a successful update.
 */
export type UploadSession = {
  /** Keys uploaded or reused during this submit attempt. */
  newKeys: string[];
  /** Prior keys replaced by new uploads. */
  supersededKeys: string[];
};

export function createUploadSession(): UploadSession {
  return { newKeys: [], supersededKeys: [] };
}

export function recordUploadedKey(
  session: UploadSession,
  storageKey: string,
  replaceKey?: string | null,
): void {
  const key = storageKey?.trim();
  if (!key) return;

  const previous = replaceKey?.trim();
  if (previous && previous === key) return;

  session.newKeys.push(key);

  if (previous && !session.supersededKeys.includes(previous)) {
    session.supersededKeys.push(previous);
  }
}

function uniqueTrimmed(keys: string[]): string[] {
  const result: string[] = [];
  for (const key of keys) {
    const trimmed = key.trim();
    if (!trimmed || result.includes(trimmed)) continue;
    result.push(trimmed);
  }
  return result;
}

function trimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function recordValue(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  return value as Record<string, unknown>;
}

export function collectSnapshotStorageKeys(
  snapshot: { coverArt?: unknown; tracks?: unknown } | null | undefined,
): string[] {
  if (!snapshot) return [];

  const keys: string[] = [];
  const cover = recordValue(snapshot.coverArt);
  const coverKey = cover
    ? trimmedString(cover.storageKey) || trimmedString(cover.url)
    : '';
  if (coverKey && !coverKey.startsWith('http')) keys.push(coverKey);

  if (!Array.isArray(snapshot.tracks)) return keys;

  for (const track of snapshot.tracks) {
    const audio = recordValue(recordValue(track)?.audioFile);
    const url = audio ? trimmedString(audio.url) : '';
    if (url && !url.startsWith('http')) keys.push(url);
  }

  return keys;
}

/**
 * Tell the server about a just-uploaded file the client rejected before it ever
 * entered the form (e.g. too short). The server only logs this; it deletes nothing.
 * Never call this for keys the form or a saved release may still use.
 */
export async function abandonUploadKeys(keys: string[]): Promise<void> {
  const uniqueKeys = uniqueTrimmed(keys);
  if (uniqueKeys.length === 0) return;

  try {
    await apiClient.post('/chunk_files/abandon', { keys: uniqueKeys });
  } catch (error) {
    console.warn('[upload] Failed to abandon orphaned S3 keys', error);
  }
}

export type FormMediaAudioFile = {
  id?: string;
  file?: File | null;
  fileName?: string;
  size?: number;
  path?: string;
  replacedPath?: string;
  duration?: number;
  hash?: string;
  fingerprint?: string;
  playbackUrl?: string;
};

export type FormMediaUpdates = {
  audioFiles?: FormMediaAudioFile[];
  audioFile?: FormMediaAudioFile | null;
  coverArt?: UploadFormData['coverArt'];
};

export function applyFormMediaUpdates(
  updates: FormMediaUpdates,
  setValue: UseFormSetValue<UploadFormData>,
): void {
  if (updates.audioFiles) {
    setValue('audioFiles', updates.audioFiles as UploadFormData['audioFiles'], {
      shouldValidate: true,
    });
  }
  if (updates.audioFile !== undefined) {
    setValue('audioFile', updates.audioFile as UploadFormData['audioFile'], {
      shouldValidate: true,
    });
  }
  if (updates.coverArt !== undefined) {
    setValue('coverArt', updates.coverArt, { shouldValidate: true });
  }
}
