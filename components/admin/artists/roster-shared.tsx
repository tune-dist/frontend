'use client';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/class-names';

export const SELECT_CLASS =
  'h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

export function formatDate(value?: string, withTime = false) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

const PILL: Record<string, string> = {
  approved: 'text-teal-300 border-teal-400/40',
  published: 'text-teal-300 border-teal-400/40',
  pending: 'text-amber-300 border-amber-300/40',
  hidden: 'text-muted-foreground border-border',
  rejected: 'text-red-300 border-red-300/40',
  revoked: 'text-red-300 border-red-300/40',
};

export function Pill({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span className={cn('inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold', PILL[tone] ?? PILL.hidden)}>
      {children}
    </span>
  );
}

export function Pager({
  page,
  limit,
  total,
  onPage,
}: {
  page: number;
  limit: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-2 pt-4 text-sm text-muted-foreground">
      <span>
        Page {page} of {pages} · {total} total
      </span>
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </div>
  );
}

export const SOURCE_LABEL: Record<string, string> = {
  managed: 'Managed (Splendorium)',
  self_service: 'Self-service (KratoLib)',
  both: 'Managed + Self-service',
};
