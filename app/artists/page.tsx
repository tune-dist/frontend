import type { Metadata } from 'next';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import { ArtistPhoto, SpotifyMark } from '@/components/artists/artist-photo';
import { FeaturedArtistCard } from '@/components/artists/artist-card';
import { ArtistGrid, ArtistSearch } from '@/components/artists/artist-directory';
import styles from '@/components/artists/artists.module.css';
import { fetchArtistDirectory } from '@/lib/api/fetch-artists.server';
import { jsonLd } from '@/lib/artists/presentation';
import { createPageMetadata, SITE_URL } from '@/lib/site-metadata';

export const revalidate = 3600;

const TITLE = 'KratoLib Artists – Singers, DJs & Producers Growing with KratoLib';
const DESCRIPTION =
  'Discover singers, DJs, producers and composers from around the world. Every artist has an official KratoLib page with their songs, videos and social links.';

export const metadata: Metadata = {
  ...createPageMetadata(TITLE, DESCRIPTION),
  alternates: { canonical: `${SITE_URL}/artists` },
  openGraph: { ...createPageMetadata(TITLE, DESCRIPTION).openGraph, url: `${SITE_URL}/artists`, type: 'website' },
};


export default async function ArtistsPage() {
  const artists = await fetchArtistDirectory();
  const featured = [
    ...artists.filter((a) => a.photo && (a.featured || a.verified)),
    ...artists.filter((a) => a.photo && !a.featured && !a.verified && a.spotifyMonthlyListeners),
  ].slice(0, 6);
  // Straight square tiles: every photo, Spotify's included, is shown whole (no tilt, no crop).
  // Uploaded photos first; artists already in Featured are skipped so faces don't repeat.
  const inFeatured = new Set(featured.map((a) => a.slug));
  const withPhoto = artists.filter((a) => a.photo);
  const fresh = withPhoto.filter((a) => !inFeatured.has(a.slug));
  const wall = [
    ...fresh.filter((a) => a.photo?.from === 'uploaded'),
    ...fresh.filter((a) => a.photo?.from !== 'uploaded'),
    ...withPhoto.filter((a) => inFeatured.has(a.slug)),
  ].slice(0, 8);
  const wallHasSpotify = wall.some((a) => a.photo?.from === 'spotify');

  const structured = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: 'KratoLib', url: SITE_URL, logo: `${SITE_URL}/logo.png` },
      {
        '@type': 'CollectionPage',
        '@id': `${SITE_URL}/artists`,
        url: `${SITE_URL}/artists`,
        name: 'KratoLib Artists',
        isPartOf: { '@type': 'WebSite', name: 'KratoLib', url: SITE_URL },
        publisher: { '@id': `${SITE_URL}/#org` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: artists.length,
          itemListElement: artists.slice(0, 50).map((a, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: a.name,
            url: `${SITE_URL}/artists/${a.slug}`,
          })),
        },
      },
    ],
  };

  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <Navbar />
      <main className={styles.main}>
        <section className={styles.hero}>
          <div className={`${styles.wrap} ${styles.heroWrap}`}>
            <div>
              <h1>
                <span className={styles.eyebrow}>KratoLib Artists · Grow with KratoLib</span>
                The voices behind <em>the music</em>
              </h1>
              <p className={styles.heroText}>
                Discover singers, DJs, producers and composers from around the world, all growing their music with
                KratoLib. Every artist has an official page with their songs, videos and social links.
              </p>
              <ArtistSearch artists={artists} />
            </div>
            {wall.length ? (
              <div>
                <div className={styles.wall} aria-hidden>
                  {wall.map((a, i) => (
                    <ArtistPhoto key={a.slug} name={a.name} photo={a.photo} sizes="160px" priority={i < 4} decorative />
                  ))}
                </div>
                {wallHasSpotify ? (
                  <p className={styles.wallNote}>
                    <SpotifyMark size={14} /> Artist photos from Spotify
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>

        <div className={styles.wrap}>
          {featured.length ? (
            <section>
              <div className={styles.sec}>
                <h2>Featured</h2>
                <p>Verified artists and the most-streamed on Spotify.</p>
              </div>
              <div className={styles.feat}>
                {featured.map((a) => (
                  <FeaturedArtistCard key={a.slug} artist={a} />
                ))}
              </div>
            </section>
          ) : null}

          <section aria-labelledby="all-artists">
            <div className={styles.sec}>
              <h2 id="all-artists">All artists</h2>
              <p>Sorted by Spotify listeners.</p>
            </div>
            <ArtistGrid artists={artists} />
          </section>

          <section className={styles.secAbout}>
            <h2>Grow with KratoLib</h2>
            <p>
              KratoLib is a global music distribution platform for independent artists and labels. Artists release
              their songs to Spotify, Apple Music, YouTube Music, JioSaavn, Amazon Music and 150+ platforms worldwide
              from one dashboard, keep ownership of their music, and track their growth in real time. Splendorium
              Entertainment provides managed distribution for label releases.
            </p>
            <p>Every artist here is growing with KratoLib. Fans can find their official songs, videos and profiles in one place.</p>
            <p>
              <a className={`${styles.btn} ${styles.btnGo}`} href="/auth?tab=signup">
                Release your music with KratoLib
              </a>
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
