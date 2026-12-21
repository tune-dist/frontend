import Link from 'next/link';
import type { ArtistCard as Card } from '@/lib/artists/types';
import { ArtistPhoto } from './artist-photo';
import styles from './artists.module.css';

export function VerifiedTick() {
  return <i className={styles.tick} title="Verified artist" aria-label="Verified" role="img" />;
}

export function ArtistCard({ artist, sizes = '(max-width: 640px) 45vw, 200px' }: { artist: Card; sizes?: string }) {
  return (
    <Link className={styles.card} href={`/artists/${artist.slug}`}>
      <ArtistPhoto name={artist.name} photo={artist.photo} sizes={sizes} />
      <h3>
        {artist.name}
        {artist.verified ? <VerifiedTick /> : null}
      </h3>
      <p>{artist.subtitle}</p>
    </Link>
  );
}

export function FeaturedArtistCard({ artist, priority }: { artist: Card; priority?: boolean }) {
  // The name fades over the picture only for our own uploads, never over a Spotify image.
  const plain = artist.photo?.from !== 'uploaded';
  return (
    <Link className={[styles.fcard, plain ? styles.fcardPlain : ''].filter(Boolean).join(' ')} href={`/artists/${artist.slug}`}>
      <ArtistPhoto name={artist.name} photo={artist.photo} sizes="(max-width: 640px) 90vw, 320px" priority={priority} />
      <div className={styles.fcardCap}>
        <h3>
          {artist.name}
          {artist.verified ? <VerifiedTick /> : null}
        </h3>
      </div>
    </Link>
  );
}
