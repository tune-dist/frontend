'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import PageLoading from '@/components/dashboard/page-loading';
import { StatementDetail } from '@/components/admin/royalties/statement-detail';
import { StatementsTable } from '@/components/admin/royalties/statements-table';
import { UnmatchedRoyalties } from '@/components/admin/royalties/unmatched-royalties';
import { UploadStatement } from '@/components/admin/royalties/upload-statement';
import { useAuth } from '@/contexts/AuthContext';
import { royaltiesAdminKeys, useRoyaltyStatements } from '@/lib/api/royalties-admin';
import { canManageRoyalties } from '@/lib/permissions';

/**
 * Royalty Imports (MANAGE_ROYALTIES): upload a statement as a draft, check
 * it, publish it to artists, or revert it. The open statement is kept in the
 * URL (?statement=<id>) so a refresh or a shared link shows the same one.
 */
function RoyaltyImports() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const allowed = canManageRoyalties(user);

  const [page, setPage] = useState(1);
  const selectedId = searchParams.get('statement') ?? '';
  const statements = useRoyaltyStatements(page, allowed);

  useEffect(() => {
    if (user && !allowed) router.replace('/dashboard');
  }, [user, allowed, router]);

  const select = useCallback(
    (id: string) => {
      router.replace(id ? `${pathname}?statement=${id}` : pathname, { scroll: false });
    },
    [router, pathname],
  );

  // Open the newest statement when none is chosen.
  const newestId = statements.data?.items[0]?.id;
  useEffect(() => {
    if (!selectedId && newestId) select(newestId);
  }, [selectedId, newestId, select]);

  if (!user || !allowed) return <PageLoading />;

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-4 pb-8">
      <div>
        <h1 className="text-3xl font-bold leading-tight">
          <span className="animated-gradient">Royalty</span> Imports
        </h1>
        <p className="mt-1 text-muted-foreground">
          Upload the monthly royalty statement, check who gets paid, then publish it to artists&apos; Finance page.
        </p>
      </div>

      <UploadStatement
        onUploaded={(statement) => {
          setPage(1);
          void queryClient.invalidateQueries({ queryKey: royaltiesAdminKeys.all });
          select(statement.id);
        }}
      />

      <StatementsTable
        data={statements.data}
        loading={statements.isPending}
        busy={statements.isFetching && statements.isPlaceholderData}
        selectedId={selectedId}
        onSelect={select}
        onPage={setPage}
      />

      {selectedId ? <StatementDetail key={selectedId} id={selectedId} onDiscarded={() => select('')} /> : null}

      <UnmatchedRoyalties enabled={allowed} />
    </div>
  );
}

export default function RoyaltyImportsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <RoyaltyImports />
    </Suspense>
  );
}
