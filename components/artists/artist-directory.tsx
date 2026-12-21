'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import type { ArtistCard as Card } from '@/lib/artists/types';
import { matchesArtist, roleLine } from '@/lib/artists/presentation';
import { ArtistCard, VerifiedTick } from './artist-card';
import { ArtistPhoto } from './artist-photo';
import styles from './artists.module.css';

const PAGE = 24;
const FILTERS = [
  { key: 'all', label: 'All artists' },
  { key: 'dj', label: 'DJs & producers' },
  { key: 'verified', label: 'Verified' },
  { key: 'photo', label: 'With photo' },
] as const;
type Filter = (typeof FILTERS)[number]['key'];

/**
 * Search box with suggestions, filters and the "All artists" grid. Works on
 * the directory the server already sent (one cached request), so typing
 * never hits the API.
 */
export function ArtistSearch({ artists }: { artists: Card[] }) {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(-1);
  const listId = 'artist-suggestions';

  const matches = useMemo(
    () => (value.trim() ? artists.filter((a) => matchesArtist(a, value)).slice(0, 6) : []),
    [artists, value],
  );

  const go = (slug: string) => router.push(`/artists/${slug}`);

  return (
    <div className={styles.search}>
      <input
        className={styles.searchInput}
        type="search"
        placeholder="Search an artist"
        aria-label="Search artists"
        autoComplete="off"
        role="combobox"
        aria-expanded={open && matches.length > 0}
        aria-controls={listId}
        aria-activedescendant={sel >= 0 ? `${listId}-${sel}` : undefined}
        value={value}
        maxLength={60}
        onChange={(e) => {
          setValue(e.target.value);
          setSel(-1);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSel((s) => Math.min(matches.length - 1, s + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSel((s) => Math.max(-1, s - 1));
          } else if (e.key === 'Enter') {
            const target = matches[sel] ?? (matches.length === 1 ? matches[0] : undefined);
            if (target) go(target.slug);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onFocus={() => setOpen(true)}
      />
      {open && value.trim() ? (
        <div className={styles.sug} id={listId} role="listbox">
          {matches.length ? (
            matches.map((a, i) => (
              <Link
                key={a.slug}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === sel}
                href={`/artists/${a.slug}`}
                className={i === sel ? styles.sugSel : undefined}
              >
                <ArtistPhoto name={a.name} photo={a.photo} sizes="40px" />
                <span>
                  {a.name}
                  {a.verified ? <VerifiedTick /> : null}
                  <br />
                  <small className={styles.small}>{roleLine(a)}</small>
                </span>
              </Link>
            ))
          ) : (
            <span className={styles.sugEmpty}>No artist matches that search.</span>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function ArtistGrid({ artists }: { artists: Card[] }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [shown, setShown] = useState(PAGE);
  const gridRef = useRef<HTMLDivElement>(null);

  const list = useMemo(() => {
    switch (filter) {
      case 'dj':
        return artists.filter((a) => a.dj);
      case 'verified':
        return artists.filter((a) => a.verified);
      case 'photo':
        return artists.filter((a) => a.photo);
      default:
        return artists;
    }
  }, [artists, filter]);

  return (
    <>
      <div className={styles.chips} role="group" aria-label="Filter artists">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={[styles.chip, filter === f.key ? styles.chipOn : ''].join(' ')}
            aria-pressed={filter === f.key}
            onClick={() => {
              setFilter(f.key);
              setShown(PAGE);
            }}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className={styles.grid} ref={gridRef}>
        {list.slice(0, shown).map((a) => (
          <ArtistCard key={a.slug} artist={a} />
        ))}
        {!list.length ? <p className={styles.empty}>No artists here yet.</p> : null}
      </div>
      {list.length > shown ? (
        <div className={styles.more}>
          <button type="button" className={`${styles.btn} ${styles.btnGo}`} onClick={() => setShown((n) => n + PAGE)}>
            Show more artists
          </button>
        </div>
      ) : null}
    </>
  );
}
