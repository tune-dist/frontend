'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { publicArtistsApi, type ClaimRelation } from '@/lib/api/artists';
import { getErrorMessage } from '@/lib/get-error-message';
import { hasEffectivePaidPlanAccess } from '@/lib/plan-access';
import { ARTIST_PLAN_REQUIRED_CODE } from '@/lib/artists/types';
import styles from './artists.module.css';

const PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const PROOF_MAX = 10 * 1024 * 1024;

/** "Is this your artist profile?" box + the three-step request dialog. */
export function ClaimProfile({ slug, artistName }: { slug: string; artistName: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [relation, setRelation] = useState<ClaimRelation>('artist');
  const [files, setFiles] = useState<File[]>([]);
  const [links, setLinks] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Managing a page needs a paid plan; the server checks too and answers ARTIST_PLAN_REQUIRED.
  const [needsPlan, setNeedsPlan] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setStep(user ? 2 : 1);
    setNeedsPlan(!!user && !hasEffectivePaidPlanAccess(user));
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && setOpen(false);
    window.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open, user, busy]);

  async function submit() {
    if (!files.length) {
      setError('Add at least one proof file (image or PDF).');
      return;
    }
    const bad = files.find((f) => !PROOF_TYPES.includes(f.type) || f.size > PROOF_MAX);
    if (bad) {
      setError(`${bad.name}: use a JPG, PNG, WebP or PDF up to 10 MB.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const proofKeys: string[] = [];
      for (const file of files) proofKeys.push(await publicArtistsApi.uploadClaimProof(file));
      const evidenceLinks = links
        .split(/\s+/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 5);
      await publicArtistsApi.claim(slug, { relation, proofKeys, evidenceLinks, note: note.trim() || undefined });
      setStep(3);
    } catch (err) {
      if ((err as { response?: { data?: { code?: string } } })?.response?.data?.code === ARTIST_PLAN_REQUIRED_CODE) {
        setNeedsPlan(true);
        return;
      }
      setError(getErrorMessage(err, 'Could not send your request. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div id="claim" className={styles.claim}>
        <p>
          <b>Is this your artist profile?</b> If you are {artistName} or an authorised representative, request access
          to update the biography, photos and music links. Every request is reviewed by the KratoLib team.
        </p>
        <button type="button" className={`${styles.btn} ${styles.btnGo}`} onClick={() => setOpen(true)}>
          Request profile access
        </button>
      </div>

      {open ? (
        <div className={styles.mod} onClick={(e) => e.target === e.currentTarget && !busy && setOpen(false)}>
          <div className={styles.box} role="dialog" aria-modal="true" aria-labelledby="claim-title" tabIndex={-1} ref={dialogRef}>
            <h2 id="claim-title">Request access to {artistName}</h2>
            <div className={styles.steps} aria-hidden>
              {[1, 2, 3].map((i) => (
                <i key={i} className={i <= step ? styles.stepOn : undefined} />
              ))}
            </div>

            {step === 1 ? (
              <>
                <p>Step 1 of 3 · Sign in or create your KratoLib account, then come back to this page.</p>
                <div className={styles.row}>
                  <button type="button" className={styles.btn} onClick={() => setOpen(false)}>
                    Cancel
                  </button>
                  <Link className={`${styles.btn} ${styles.btnGo}`} href="/auth?tab=login">
                    Sign in
                  </Link>
                </div>
              </>
            ) : null}

            {step === 2 && needsPlan ? (
              <>
                <p>
                  Managing an artist page is part of every paid KratoLib plan. Buy any plan, then come back here to
                  request access to this page.
                </p>
                <div className={styles.row}>
                  <button type="button" className={styles.btn} onClick={() => setOpen(false)}>
                    Cancel
                  </button>
                  <Link className={`${styles.btn} ${styles.btnGo}`} href="/dashboard/subscription">
                    See plans
                  </Link>
                </div>
              </>
            ) : null}

            {step === 2 && !needsPlan ? (
              <>
                <p>Step 2 of 3 · Show that you are the artist or their official team.</p>
                <label htmlFor="claim-relation">You are</label>
                <select id="claim-relation" className={styles.field} value={relation} onChange={(e) => setRelation(e.target.value as ClaimRelation)}>
                  <option value="artist">The artist</option>
                  <option value="manager">Artist manager</option>
                  <option value="label">Label representative</option>
                </select>
                <label htmlFor="claim-proof">Proof of identity and ownership</label>
                <input
                  id="claim-proof"
                  className={styles.field}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 3))}
                />
                <p className={styles.small}>
                  {relation === 'artist'
                    ? 'For example a Spotify for Artists or YouTube Studio screenshot showing this profile, plus a photo ID.'
                    : 'A signed letter from the artist or label authorising you, plus your photo ID.'}{' '}
                  Up to 3 files, 10 MB each. Only the KratoLib team can see them.
                </p>
                <label htmlFor="claim-links">Links that prove it</label>
                <textarea
                  id="claim-links"
                  className={styles.field}
                  rows={3}
                  maxLength={1500}
                  placeholder="Spotify for Artists, official Instagram…"
                  value={links}
                  onChange={(e) => setLinks(e.target.value)}
                />
                <label htmlFor="claim-note">Anything else (optional)</label>
                <textarea id="claim-note" className={styles.field} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                {error ? <p className={styles.err} role="alert">{error}</p> : null}
                <div className={styles.row}>
                  <button type="button" className={styles.btn} onClick={() => setOpen(false)} disabled={busy}>
                    Cancel
                  </button>
                  <button type="button" className={`${styles.btn} ${styles.btnGo}`} onClick={submit} disabled={busy}>
                    {busy ? 'Sending…' : 'Send request'}
                  </button>
                </div>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <p>
                  <b>Request submitted.</b>
                </p>
                <p>
                  The KratoLib team checks your proof. Once approved you can edit your photo, bio and links from
                  Dashboard → Artist Page. The blue tick is a separate approval.
                </p>
                <div className={styles.row}>
                  <button type="button" className={`${styles.btn} ${styles.btnGo}`} onClick={() => setOpen(false)}>
                    Done
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
