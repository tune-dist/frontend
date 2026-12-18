'use client';

import { Check, Info, Lock } from 'lucide-react';
import { useState } from 'react';
import { useMyPayouts, type FinanceMeta, type FinanceOverview, type PayoutRequest } from '@/lib/api/finance';
import { cn } from '@/lib/class-names';
import { formatInr, formatMonth } from '@/lib/royalties/format';
import { Skeleton } from '@/components/analytics/stream/ui';
import { Meter, MIN_PAYOUT } from './finance-ui';
import { MinimumDialog, RequestPaymentDialog } from './payout-dialogs';

/** "Revenue of all time" (ignores the period and filters) + the balance card. */
export function FinanceHero({
  meta,
  overview,
  onUpgrade,
}: {
  meta: FinanceMeta;
  overview?: FinanceOverview;
  onUpgrade: () => void;
}) {
  return (
    <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <AllTimeCard meta={meta} overview={overview} />
      <BalanceCard meta={meta} overview={overview} onUpgrade={onUpgrade} />
    </div>
  );
}

function AllTimeCard({ meta, overview }: { meta: FinanceMeta; overview?: FinanceOverview }) {
  const all = overview?.allTime;
  return (
    <section className="glass-card rounded-xl border p-6 hover:border-border hover:bg-card/50 hover:shadow-none">
      <div className="text-[13px] font-semibold text-muted-foreground">
        {meta.scope.mode === 'all' ? 'Revenue of all time, every account' : 'Revenue of all time'}
      </div>
      {all ? (
        <>
          <div className="mt-1 text-[40px] font-extrabold leading-tight tabular-nums">{formatInr(all.amount)}</div>
          <div className="text-sm text-muted-foreground">
            Earned since <b className="text-foreground">{formatMonth(all.since)}</b>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Mini
              label={all.lastMonth ? `Earned in ${formatMonth(all.lastMonth.month)}` : 'Latest month'}
              value={all.lastMonth ? formatInr(all.lastMonth.amount) : '–'}
            />
            <Mini label="Earned most on" value={all.topStore?.label ?? '–'} />
            <Mini label="Releases earning" value={all.releasesEarning.toLocaleString('en-IN')} />
          </div>
        </>
      ) : (
        <div className="mt-2 grid gap-3">
          <Skeleton className="h-11 w-56" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-16" />
        </div>
      )}
    </section>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-zinc-900/40 px-3.5 py-3">
      <span className="block truncate text-xs font-semibold text-zinc-500">{label}</span>
      <b className="block truncate text-base font-bold tabular-nums" title={value}>
        {value}
      </b>
    </div>
  );
}

function BalanceCard({
  meta,
  overview,
  onUpgrade,
}: {
  meta: FinanceMeta;
  overview?: FinanceOverview;
  onUpgrade: () => void;
}) {
  const own = meta.scope.mode === 'own';
  const payouts = useMyPayouts(own);
  const [dialog, setDialog] = useState<'request' | 'minimum' | null>(null);

  const p = own ? payouts.data : undefined;
  const balance = p?.balance ?? overview?.allTime.balance ?? 0;
  const minimum = p?.minimum ?? MIN_PAYOUT;
  const account = meta.account;
  const reached = balance >= minimum;
  const loaded = own ? !!p : !!overview;

  let note: string;
  if (meta.scope.mode === 'all') {
    note = 'Total still owed across every account.';
  } else if (account && !account.canWithdraw) {
    note = own
      ? 'Your earnings are safe in your account. Choose a plan to withdraw them.'
      : 'This account is on the Free plan, so it can’t withdraw until it upgrades.';
  } else if (balance < 0) {
    note = `A royalty statement was corrected after ${own ? 'you were' : 'this account was'} paid, so ${formatInr(
      -balance,
    )} already paid is covered by new earnings first. Money already paid is never asked back here.`;
  } else if (reached) {
    note = own
      ? `You have crossed the ${formatInr(minimum)} minimum. You can request a payment now.`
      : `This account has crossed the ${formatInr(minimum)} minimum.`;
  } else {
    note = `${formatInr(Math.max(0, minimum - balance))} more to reach the ${formatInr(minimum)} minimum transfer.`;
  }

  const paidOut = p?.paid ?? overview?.allTime.paidOut ?? 0;

  return (
    <section className="glass-card flex flex-col rounded-xl border p-6 hover:border-border hover:bg-card/50 hover:shadow-none">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">{own ? 'My available balance' : 'Available balance'}</h2>
        <span className="text-xs text-zinc-500">Minimum transfer {formatInr(minimum)}</span>
      </div>
      {!loaded ? (
        <div className="mt-3 grid gap-3">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-2" />
          <Skeleton className="h-11" />
        </div>
      ) : p?.openRequest ? (
        <OpenRequest request={p.openRequest} />
      ) : (
        <>
          <b className="mt-2 text-[32px] font-extrabold leading-tight tabular-nums">{formatInr(balance)}</b>
          <div className="mt-2">
            <Meter percent={(balance / minimum) * 100} color={reached ? '#4ade80' : '#8b5cf6'} />
          </div>
          <p className="mb-4 mt-2 text-[13px] text-zinc-400">{note}</p>
          {paidOut > 0 ? (
            <p className="-mt-2 mb-4 text-[12.5px] text-zinc-500">{formatInr(paidOut)} paid out so far.</p>
          ) : null}
          {account?.keepPercent !== null && account?.keepPercent !== undefined ? (
            <p className="mb-4 flex items-start gap-2 text-[12.5px] text-zinc-500">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>
                {own ? 'You keep' : 'Keeps'} {account.keepPercent}% of new royalties on the{' '}
                {account.planTitle ?? 'current'} plan. Amounts already added don’t change.
              </span>
            </p>
          ) : null}
          <div className="mt-auto">
            {own && p ? (
              p.block === 'free_plan' ? (
                <button type="button" onClick={onUpgrade} className={bigButton}>
                  <Lock className="h-4 w-4" aria-hidden />
                  Upgrade to withdraw
                </button>
              ) : p.block === 'not_configured' ? (
                <button type="button" disabled className={cn(bigButton, 'bg-zinc-800 text-zinc-400')}>
                  Payment requests are unavailable right now
                </button>
              ) : p.block === 'below_minimum' ? (
                <button
                  type="button"
                  onClick={() => setDialog('minimum')}
                  className={cn(bigButton, 'bg-zinc-700 hover:bg-zinc-600')}
                >
                  Request payment
                </button>
              ) : (
                <button type="button" onClick={() => setDialog('request')} className={bigButton}>
                  Request payment
                </button>
              )
            ) : null}
          </div>
        </>
      )}
      {own && p ? (
        <>
          <RequestPaymentDialog
            payouts={p}
            open={dialog === 'request'}
            onOpenChange={(o) => setDialog(o ? 'request' : null)}
          />
          <MinimumDialog
            open={dialog === 'minimum'}
            onOpenChange={(o) => setDialog(o ? 'minimum' : null)}
            balance={p.balance}
            minimum={p.minimum}
          />
        </>
      ) : null}
    </section>
  );
}

const bigButton =
  'flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white hover:bg-primary/90 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500';

/** Progress of the request in flight: Requested ✓ → Sent. */
function OpenRequest({ request }: { request: PayoutRequest }) {
  return (
    <div className="mt-2">
      <b className="block text-[22px] font-extrabold tabular-nums">Your payment of {formatInr(request.amount)}</b>
      <ol className="my-4 flex items-center gap-2 text-[13px] font-semibold" aria-label="Payment progress">
        <li className="flex items-center gap-1.5 text-green-400">
          <span className="grid h-5 w-5 place-content-center rounded-full bg-green-500/15">
            <Check className="h-3.5 w-3.5" aria-hidden />
          </span>
          Requested
        </li>
        <li aria-hidden className="h-px flex-1 bg-zinc-700" />
        <li className="flex items-center gap-1.5 text-zinc-500">
          <span className="h-5 w-5 rounded-full border border-zinc-600" />
          Sent
        </li>
      </ol>
      <p className="text-[13.5px] leading-relaxed text-zinc-300">
        Request <b>{request.reference}</b> for {formatInr(request.amount)} is received, to the {request.bankName} account
        ending {request.last4}. We’ll email you when it’s sent; it usually reaches your bank within 7–10 business days.
      </p>
      <p className="mt-3 text-[12.5px] text-zinc-500">
        New earnings added meanwhile stay in your balance for your next request.
      </p>
    </div>
  );
}
