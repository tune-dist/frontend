import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import { ArtistPhoto, SpotifyMark } from '@/components/artists/artist-photo';
import { ArtistCard, VerifiedTick } from '@/components/artists/artist-card';
import { LazyEmbed } from '@/components/artists/lazy-embed';
import { ClaimProfile } from '@/components/artists/claim-profile';
import styles from '@/components/artists/artists.module.css';
import { fetchArtist } from '@/lib/api/fetch-artists.server';
import type { ArtistDetail, ArtistLink } from '@/lib/artists/types';
import { compactNumber, humanList, jsonLd, roleLine } from '@/lib/artists/presentation';
import { OG_IMAGE, SITE_URL } from '@/lib/site-metadata';

export const revalidate = 3600;

type Props = { params: { slug: string } };

const SOCIAL: Record<ArtistLink['platform'], { color: string; icon: string; action: string }> = {
  spotify: { color: '#1db954', icon: 'S', action: 'Open' },
  instagram: { color: '#d62976', icon: 'IG', action: 'Follow' },
  youtube: { color: '#ff0033', icon: 'YT', action: 'Subscribe' },
  appleMusic: { color: '#fa2d48', icon: 'A', action: 'Open' },
  facebook: { color: '#1877f2', icon: 'f', action: 'Follow' },
  x: { color: '#333', icon: 'X', action: 'Follow' },
  website: { color: '#2fd6c4', icon: 'W', action: 'Visit' },
};

function socialCaption(link: ArtistLink, artist: ArtistDetail): string {
  if (link.platform === 'spotify') {
    return artist.spotifyMonthlyListeners
      ? `${compactNumber(artist.spotifyMonthlyListeners)} monthly listeners`
      : 'Listen';
  }
  if (link.handle) return `@${link.handle}`;
  if (link.platform === 'youtube') return 'Subscribe';
  if (link.platform === 'website') return link.url.replace(/^https:\/\//, '');
  return link.platform === 'appleMusic' ? 'Listen' : 'Follow';
}

function describe(artist: ArtistDetail): string {
  const roles = (artist.roles.length ? artist.roles : ['Artist']).join(', ').toLowerCase();
  const genre = artist.genre ? `, ${artist.genre.toLowerCase()} ${roles},` : '';
  return `Listen to ${artist.name}${genre} on KratoLib. Official songs, videos, biography and Spotify, Instagram and YouTube links.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const artist = await fetchArtist(params.slug);
  if (!artist) return { title: 'Artist not found | KratoLib', robots: { index: false, follow: false } };

  const url = `${SITE_URL}/artists/${artist.slug}`;
  const title = `${artist.name} – Songs, Biography & Music | KratoLib`;
  const description = describe(artist);
  // Share cards crop and overlay the picture, so only our own uploads go there.
  const image =
    artist.photo?.from === 'uploaded'
      ? { url: artist.photo.url, width: artist.photo.width, height: artist.photo.height, alt: artist.name }
      : OG_IMAGE;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: artist.indexable
      ? { index: true, follow: true, googleBot: { 'max-image-preview': 'large' } }
      : { index: false, follow: true },
    openGraph: { title, description, url, type: 'profile', siteName: 'KratoLib', locale: 'en_IN', images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}

function structuredData(artist: ArtistDetail) {
  const url = `${SITE_URL}/artists/${artist.slug}`;
  const sameAs = artist.links.map((l) => l.url);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: 'KratoLib', url: SITE_URL, logo: `${SITE_URL}/logo.png` },
      {
        '@type': 'ProfilePage',
        '@id': url,
        url,
        name: `${artist.name} – KratoLib`,
        dateModified: artist.updatedAt,
        isPartOf: { '@id': `${SITE_URL}/artists` },
        mainEntity: { '@id': `${url}#artist` },
        breadcrumb: {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Artists', item: `${SITE_URL}/artists` },
            { '@type': 'ListItem', position: 2, name: artist.name, item: url },
          ],
        },
      },
      {
        '@type': 'Person',
        '@id': `${url}#artist`,
        name: artist.name,
        url,
        // Search engines: uploaded or Spotify images. Instagram CDN links expire, so never those.
        ...(artist.photo && artist.photo.from !== 'instagram' ? { image: artist.photo.url } : {}),
        jobTitle: artist.roles.length ? artist.roles.join(', ') : 'Artist',
        ...(artist.genre ? { genre: artist.genre } : {}),
        ...(artist.bio ? { description: artist.bio } : {}),
        ...(artist.aliases.length ? { alternateName: artist.aliases } : {}),
        ...(sameAs.length ? { sameAs } : {}),
      },
      ...artist.recordings.map((r) => ({
        '@type': 'MusicRecording',
        name: r.title,
        byArtist: { '@id': `${url}#artist` },
        ...(r.releaseDate ? { datePublished: r.releaseDate } : {}),
      })),
    ],
  };
}

export default async function ArtistPage({ params }: Props) {
  const artist = await fetchArtist(params.slug);
  if (!artist) notFound();
  // Old slugs resolve to the artist; send visitors and crawlers to the current one.
  if (artist.slug !== params.slug) permanentRedirect(`/artists/${artist.slug}`);

  const instagram = artist.links.find((l) => l.platform === 'instagram');
  const spotifyProfile =
    artist.links.find((l) => l.platform === 'spotify')?.url ??
    (artist.spotifyId ? `https://open.spotify.com/artist/${encodeURIComponent(artist.spotifyId)}` : undefined);
  const roles = artist.roles.length ? artist.roles.map((r) => r.toLowerCase()) : [];

  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData(artist)) }} />
      <div className={styles.pfbg} aria-hidden>
        {/* Blurred backdrop: our own uploads only, never a blurred Spotify image. */}
        <ArtistPhoto
          name={artist.name}
          photo={artist.photo?.from === 'uploaded' ? artist.photo : null}
          sizes="100vw"
          decorative
        />
      </div>
      <Navbar />
      <main className={styles.main}>
        <div className={styles.pf}>
          <nav className={styles.crumb} aria-label="Breadcrumb">
            <Link href="/artists">Artists</Link> / {artist.name}
          </nav>

          <div>
            <div className={styles.cimg}>
              <ArtistPhoto name={artist.name} photo={artist.photo} sizes="(max-width: 640px) 100vw, 640px" priority />
            </div>
            {artist.photo?.from === 'spotify' && spotifyProfile ? (
              <a className={styles.photoCredit} href={spotifyProfile} target="_blank" rel="noopener noreferrer nofollow">
                <SpotifyMark /> Photo from Spotify
              </a>
            ) : null}
          </div>
          <div className={styles.ident}>
            <h1>
              {artist.name}
              {artist.verified ? <VerifiedTick /> : null}
            </h1>
            <div className={styles.tag}>{roleLine(artist)}</div>
            <div className={styles.growb}>Growing with KratoLib</div>
          </div>

          {artist.links.length ? (
            <div className={styles.socs}>
              {artist.links.map((link) => {
                const s = SOCIAL[link.platform];
                return (
                  <a
                    key={link.platform}
                    className={styles.soc}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    style={{ '--k': s.color } as CSSProperties}
                  >
                    <span className={styles.ic}>{s.icon}</span>
                    <b>{link.label}</b>
                    <small>{socialCaption(link, artist)}</small>
                    <span className={styles.socAction}>{s.action}</span>
                  </a>
                );
              })}
            </div>
          ) : null}

          <section className={styles.blk}>
            <h2>About {artist.name}</h2>
            <div className={styles.about}>
              {artist.bio ? (
                <p>{artist.bio}</p>
              ) : (
                <>
                  <p>
                    {artist.name}{' '}
                    {roles.length
                      ? `is a ${humanList(roles)}`
                      : artist.genre
                        ? `is a ${artist.genre.toLowerCase()} artist`
                        : 'is an artist'}{' '}
                    whose music is distributed through KratoLib.
                  </p>
                  <p className={styles.note}>
                    Biography coming soon. {artist.name} can add their own story after claiming this page.
                  </p>
                </>
              )}
            </div>
          </section>

          {artist.topSongs.length ? (
            <section className={styles.blk}>
              <h2>
                {artist.name} songs<small>Released with KratoLib</small>
              </h2>
              <ol className={styles.tops}>
                {artist.topSongs.map((song, i) => {
                  const play = song.listenLinks.find((l) => l.key === 'spotify') ?? song.listenLinks[0];
                  return (
                    <li key={song.id}>
                      <span className={styles.n}>{i + 1}</span>
                      <ArtistPhoto name={song.title} src={song.coverUrl} sizes="44px" />
                      <span>
                        <b>
                          {song.title}
                          {song.version ? ` (${song.version})` : ''}
                        </b>
                        <small>
                          {song.label ? `Released by ${song.label} · ` : ''}
                          {song.credit}
                        </small>
                      </span>
                      {play ? (
                        <a
                          className={styles.pl}
                          href={play.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Play ${song.title} on ${play.name}`}
                        >
                          <span className={styles.play} />
                        </a>
                      ) : (
                        <span />
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : null}

          {artist.spotifyId ? (
            <section className={styles.blk}>
              <h2>Listen to {artist.name}</h2>
              <LazyEmbed kind="spotify" id={artist.spotifyId} name={artist.name} />
            </section>
          ) : null}

          {artist.youtubeChannelId ? (
            <section className={styles.blk}>
              <h2>{artist.name} videos</h2>
              <LazyEmbed kind="youtube" id={artist.youtubeChannelId} name={artist.name} />
            </section>
          ) : null}

          {instagram ? (
            <section className={styles.blk}>
              <h2>Instagram</h2>
              <div className={styles.ig}>
                <ArtistPhoto name={artist.name} photo={artist.photo} sizes="64px" decorative />
                <div>
                  <h3>@{instagram.handle}</h3>
                  <p>{artist.name} on Instagram</p>
                </div>
                <a className={`${styles.btn} ${styles.btnGo}`} href={instagram.url} target="_blank" rel="noopener noreferrer nofollow">
                  Follow
                </a>
              </div>
            </section>
          ) : null}

          {artist.collaborators.length ? (
            <section className={styles.blk}>
              <h2>Collaborations</h2>
              <div className={styles.mini}>
                {artist.collaborators.map((a) => (
                  <ArtistCard key={a.slug} artist={a} sizes="96px" />
                ))}
              </div>
            </section>
          ) : null}

          {artist.similar.length ? (
            <section className={styles.blk}>
              <h2>Fans also explore</h2>
              <div className={styles.mini}>
                {artist.similar.map((a) => (
                  <ArtistCard key={a.slug} artist={a} sizes="96px" />
                ))}
              </div>
            </section>
          ) : null}

          {artist.distribution.length ? (
            <section className={styles.blk}>
              <h2>Distribution Services</h2>
              <div className={styles.dist}>
                {artist.distribution.map((group) => (
                  <div key={group.provider} className={styles.distCard}>
                    <b>{group.provider}</b>
                    <span>{group.service}</span>
                    <p>{group.intro}</p>
                    <ul className={styles.lbl}>
                      {group.labels.map((label) => (
                        <li key={label.name}>
                          <b>{label.name}</b>
                          <p>
                            {label.titles.join(' · ')}
                            {label.more ? ' and more' : ''}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className={styles.blk}>
            <h2>{artist.name} grows with KratoLib</h2>
            <div className={styles.about}>
              <p>
                KratoLib is a global music distribution platform that helps independent artists and labels release
                music on Spotify, Apple Music, YouTube Music, JioSaavn and 150+ platforms worldwide. Splendorium
                Entertainment provides managed distribution for label releases.
              </p>
              <p>
                <a className={`${styles.btn} ${styles.btnGo}`} href="/auth?tab=signup">
                  Grow your music with KratoLib
                </a>
              </p>
            </div>
          </section>

          {artist.claimable ? <ClaimProfile slug={artist.slug} artistName={artist.name} /> : null}

          {/* About this page only. KratoLib is the distributor, not the artist's representative. */}
          <p className={styles.correction}>
            Something wrong on this page?{' '}
            <a href={`mailto:info@kratolib.com?subject=${encodeURIComponent(`Correction: ${artist.name} artist page`)}`}>
              Report a correction
            </a>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
