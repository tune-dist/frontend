import Image from 'next/image';
import type { CSSProperties } from 'react';
import type { ArtistPhoto as Photo } from '@/lib/artists/types';
import { initialsFor, paletteFor } from '@/lib/artists/presentation';
import styles from './artists.module.css';

type Props = {
  name: string;
  photo?: Photo | null;
  /** Plain URL (song covers). */
  src?: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** Decorative copies (blurred background, photo wall). */
  decorative?: boolean;
};

const optimisable = (url: string) => {
  const host = process.env.ARTIST_MEDIA_HOST;
  try {
    return !!host && new URL(url).hostname === host;
  } catch {
    return false;
  }
};

/** The Spotify icon, for crediting a linked Spotify image. */
export function SpotifyMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden focusable="false">
      <circle cx="12" cy="12" r="12" fill="#1DB954" />
      <path
        d="M17.2 10.6c-2.8-1.7-7.4-1.8-10-1-.4.1-.9-.1-1-.6-.1-.4.1-.9.6-1 3-.9 8.1-.7 11.3 1.2.4.2.5.7.3 1.1-.3.4-.8.5-1.2.3zm-.1 2.6c-.2.3-.6.4-1 .2-2.3-1.4-5.9-1.9-8.6-1-.4.1-.8-.1-.9-.5-.1-.4.1-.8.5-.9 3.1-.9 7.1-.5 9.8 1.2.3.2.4.7.2 1zm-1.1 2.5c-.2.3-.5.3-.8.2-2-1.2-4.6-1.5-7.6-.8-.3.1-.6-.1-.7-.4-.1-.3.1-.6.4-.7 3.3-.8 6.1-.4 8.4.9.3.2.4.5.3.8z"
        fill="#000"
      />
    </svg>
  );
}

/** Photo with the design's initials fallback (never text on the photo itself). */
export function ArtistPhoto({ name, photo, src, className, sizes = '200px', priority, decorative }: Props) {
  const [c, c2] = paletteFor(name);
  const url = photo?.url ?? src;
  // A Spotify / Instagram image is the platform's own: shown whole (no crop), never restyled.
  const linked = photo && photo.from !== 'uploaded';
  const style = { '--c': c, '--c2': c2 } as CSSProperties;
  return (
    <div
      className={[styles.ph, linked ? styles.phLinked : '', className].filter(Boolean).join(' ')}
      style={style}
      aria-hidden={decorative || undefined}
    >
      <span aria-hidden>{initialsFor(name)}</span>
      {url ? (
        <Image
          src={url}
          alt={decorative ? '' : name}
          fill
          sizes={sizes}
          priority={priority}
          // Linked images are served exactly as the platform sends them.
          unoptimized={linked || !optimisable(url)}
        />
      ) : null}
    </div>
  );
}
