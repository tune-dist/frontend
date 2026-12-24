import type { UseFormGetValues, UseFormSetValue } from 'react-hook-form';
import type { UploadFormData } from '@/components/dashboard/upload/upload-form.schema';

/** Server code: a saved audio/cover key is not in storage; the user must re-upload. */
export const MEDIA_MISSING_CODE = 'MEDIA_MISSING';

const TRACK_AUDIO_FIELD = /^tracks\.(\d+)\.audioFile$/;

export const AUDIO_STEP = 2;
export const COVER_ART_STEP = 4;

type ApiErrorShape = {
  response?: { data?: { code?: unknown; errors?: Array<{ field?: unknown }> } };
};

/** Fields named in a MEDIA_MISSING response (`coverArt`, `audioFile`, `tracks.N.audioFile`). */
export function getMissingMediaFields(error: unknown): string[] {
  const data = (error as ApiErrorShape | null)?.response?.data;
  if (!data || data.code !== MEDIA_MISSING_CODE || !Array.isArray(data.errors)) return [];
  const fields = data.errors
    .map((entry) => (typeof entry?.field === 'string' ? entry.field : ''))
    .filter((field) => field === 'coverArt' || field === 'audioFile' || TRACK_AUDIO_FIELD.test(field));
  return Array.from(new Set(fields));
}

export function isAudioMediaField(field: string): boolean {
  return field === 'audioFile' || TRACK_AUDIO_FIELD.test(field);
}

/** Wizard step for a media field: audio 2, cover 4. */
export function mediaFieldStep(field: string): number | null {
  if (field === 'coverArt') return COVER_ART_STEP;
  if (isAudioMediaField(field)) return AUDIO_STEP;
  return null;
}

type AudioEntry = { id?: string; fileName?: string; path?: string } & Record<string, unknown>;

/** Keep only what the UI needs to show the slot (id + name); drop every key source. */
function strippedAudioEntry(entry: AudioEntry): AudioEntry {
  return { id: entry.id, fileName: entry.fileName ?? '' };
}

const quiet = { shouldValidate: false, shouldDirty: true } as const;

/**
 * After MEDIA_MISSING, remove the dead key from EVERY place the payload builder
 * can read it, so the next submit cannot send it again and the user is made to
 * select the file again (which uploads a new copy).
 *
 * Cover: the whole coverArt value (path, storageKey, url, file, replacedPath),
 * the preview and the validation status. Audio: the matching audioFiles[] entry
 * and, when it is the same file, the root audioFile (single).
 */
export function clearMissingMedia(
  fields: string[],
  getValues: UseFormGetValues<UploadFormData>,
  setValue: UseFormSetValue<UploadFormData>,
): void {
  if (fields.includes('coverArt')) {
    setValue('coverArt', null, quiet);
    setValue('coverArtPreview', '', quiet);
    setValue('coverArtValidationStatus', '', quiet);
    setValue('coverArtValidationIssues', [], quiet);
    setValue('coverArtConsent', false, quiet);
  }

  const audioFields = fields.filter(isAudioMediaField);
  if (audioFields.length === 0) return;

  const tracks = (getValues('tracks') ?? []) as Array<{ audioFileId?: string }>;
  const audioFiles = (getValues('audioFiles') ?? []) as AudioEntry[];
  const root = getValues('audioFile') as AudioEntry | null | undefined;

  const deadIds = new Set<string>();
  const deadPaths = new Set<string>();
  for (const field of audioFields) {
    const match = TRACK_AUDIO_FIELD.exec(field);
    const index = match ? Number(match[1]) : 0;
    const id = tracks[index]?.audioFileId ?? (field === 'audioFile' ? root?.id : undefined);
    if (id) deadIds.add(id);
    const entry = id ? audioFiles.find((af) => af.id === id) : audioFiles[index];
    if (entry?.path) deadPaths.add(entry.path);
    if (field === 'audioFile' || (index === 0 && root && (!id || root.id === id))) {
      if (root?.path) deadPaths.add(root.path);
      if (root?.id) deadIds.add(root.id);
    }
  }

  const isDead = (entry: AudioEntry | null | undefined) =>
    !!entry && ((!!entry.id && deadIds.has(entry.id)) || (!!entry.path && deadPaths.has(entry.path)));

  if (audioFiles.some(isDead)) {
    setValue(
      'audioFiles',
      audioFiles.map((entry) => (isDead(entry) ? strippedAudioEntry(entry) : entry)) as UploadFormData['audioFiles'],
      quiet,
    );
  }

  if (isDead(root)) {
    setValue('audioFile', null, quiet);
    setValue('audioFileName', '', quiet);
  }
}
