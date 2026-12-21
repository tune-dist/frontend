'use client';

import { useState, type CSSProperties } from 'react';
import styles from './artists.module.css';

type Props =
  | { kind: 'spotify'; id: string; name: string }
  | { kind: 'youtube'; id: string; name: string };

const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;
const YOUTUBE_CHANNEL = /^UC[A-Za-z0-9_-]{22}$/;

/**
 * A poster that becomes the real player on tap. Third-party iframes (and
 * their cookies and ~1 MB of script) load only when a visitor asks for them,
 * which keeps the page fast and Lighthouse-friendly.
 */
export function LazyEmbed(props: Props) {
  const [on, setOn] = useState(false);
  const spotify = props.kind === 'spotify';
  if (spotify ? !SPOTIFY_ID.test(props.id) : !YOUTUBE_CHANNEL.test(props.id)) return null;

  if (on) {
    return (
      <div className={styles.embed}>
        {spotify ? (
          <iframe
            title={`${props.name} on Spotify`}
            src={`https://open.spotify.com/embed/artist/${props.id}?theme=0`}
            height={352}
            loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          />
        ) : (
          <iframe
            title={`${props.name} on YouTube`}
            src={`https://www.youtube-nocookie.com/embed/videoseries?list=UU${props.id.slice(2)}`}
            style={{ aspectRatio: '16 / 9', height: 'auto' }}
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={styles.poster}
      style={{ '--k': spotify ? '#1db954' : '#ff0033' } as CSSProperties}
      onClick={() => setOn(true)}
    >
      <span className={styles.pb}>
        <span className={styles.play} />
      </span>
      <span>
        <b>{spotify ? 'Play on Spotify' : 'Watch on YouTube'}</b>
        <br />
        <small>{spotify ? `Popular tracks by ${props.name}` : 'Latest videos from the official channel'}</small>
      </span>
    </button>
  );
}
