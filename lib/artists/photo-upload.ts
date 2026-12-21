/**
 * Artist photo uploads (guide): the browser crops the picture square from the
 * centre and re-encodes it as WebP, at most 2 MB. The server still re-encodes
 * it with sharp (strips EXIF/GPS) and checks the size again.
 */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_MIN_PX = 300;
export const PHOTO_OUTPUT_PX = 800;

export interface SquareCrop {
  sx: number;
  sy: number;
  size: number;
}

/** Centre square of a width × height picture. */
export function centerSquare(width: number, height: number): SquareCrop {
  const size = Math.min(width, height);
  return { sx: Math.floor((width - size) / 2), sy: Math.floor((height - size) / 2), size };
}

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

/** Crop square + WebP in the browser. Throws a user-facing message on a bad file. */
export async function prepareArtistPhoto(file: File): Promise<File> {
  if (!ACCEPTED.includes(file.type)) throw new Error('Use a JPG, PNG or WebP image.');
  if (file.size > 20 * 1024 * 1024) throw new Error('That image is too large. Use one under 20 MB.');
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('That file is not a readable image.');
  });
  try {
    const { sx, sy, size } = centerSquare(bitmap.width, bitmap.height);
    if (size < PHOTO_MIN_PX) throw new Error(`The photo must be at least ${PHOTO_MIN_PX}×${PHOTO_MIN_PX} pixels.`);
    const out = Math.min(size, PHOTO_OUTPUT_PX);
    const canvas = document.createElement('canvas');
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not process the image.');
    ctx.drawImage(bitmap, sx, sy, size, size, 0, 0, out, out);
    for (const quality of [0.86, 0.75, 0.6]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
      if (blob && blob.type === 'image/webp' && blob.size <= PHOTO_MAX_BYTES) {
        return new File([blob], 'photo.webp', { type: 'image/webp' });
      }
    }
    throw new Error('Could not make the photo small enough (2 MB). Try another image.');
  } finally {
    bitmap.close();
  }
}

export const PHOTO_SOURCE_LABEL: Record<'uploaded' | 'spotify' | 'instagram', string> = {
  uploaded: 'Uploaded photo',
  spotify: 'From Spotify',
  instagram: 'From Instagram',
};
