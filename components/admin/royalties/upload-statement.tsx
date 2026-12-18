'use client';

import { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { Section, ghostButton } from '@/components/analytics/stream/ui';
import { royaltiesAdminApi, uploadIssues, type RoyaltyStatementDetail } from '@/lib/api/royalties-admin';
import { getErrorMessage } from '@/lib/get-error-message';
import { Notice } from './royalty-ui';

/**
 * Upload a royalty CSV. The server checks every line and saves it as a draft
 * that users can't see; on success the parent opens the draft for review.
 */
export function UploadStatement({ onUploaded }: { onUploaded: (statement: RoyaltyStatementDetail) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; issues: Array<{ line: number; message: string }> } | null>(
    null,
  );

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      onUploaded(await royaltiesAdminApi.upload(file));
    } catch (e) {
      setError({ message: getErrorMessage(e, 'Upload failed'), issues: uploadIssues(e) });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <Section
      title="Upload royalty statement"
      note="The monthly CSV from the distributor. Only the net royalty column is used. Nothing is shown to artists until you publish."
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        aria-label="Royalty statement CSV"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white hover:bg-violet-600 disabled:opacity-60"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
          {busy ? 'Checking file…' : 'Choose CSV file'}
        </button>
        {error ? (
          <button type="button" className={ghostButton} onClick={() => setError(null)}>
            Dismiss
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="mt-4">
          <Notice tone="danger" title={error.message}>
            {error.issues.length ? (
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {error.issues.map((issue) => (
                  <li key={`${issue.line}-${issue.message}`}>
                    Line {issue.line}: {issue.message}
                  </li>
                ))}
              </ul>
            ) : null}
          </Notice>
        </div>
      ) : null}
    </Section>
  );
}
