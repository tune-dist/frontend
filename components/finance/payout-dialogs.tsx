'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Landmark, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { fieldClass, ghostButton } from '@/components/analytics/stream/ui';
import { financeApi, financeKeys, type MyPayouts } from '@/lib/api/finance';
import { getErrorMessage } from '@/lib/get-error-message';
import { cn } from '@/lib/class-names';
import { bankFormError, EMPTY_BANK_FORM as EMPTY, toAccountInput as toInput, type BankFormState as FormState } from '@/lib/royalties/bank-form';
import { formatInr } from '@/lib/royalties/format';

export const primaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white hover:bg-violet-600 disabled:cursor-not-allowed disabled:opacity-60';

function useRefreshFinance() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return () => queryClient.invalidateQueries({ queryKey: financeKeys.all(user?._id ?? '') });
}

function BankFields({
  form,
  onChange,
  disabled,
}: {
  form: FormState;
  onChange: (form: FormState) => void;
  disabled: boolean;
}) {
  const field = (key: keyof FormState) => ({
    value: form[key],
    disabled,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => onChange({ ...form, [key]: event.target.value }),
    className: cn(fieldClass, 'w-full'),
  });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-xs font-semibold text-zinc-400 sm:col-span-2">
        Account holder name
        <input {...field('holderName')} required maxLength={100} autoComplete="name" placeholder="Exactly as in your bank" />
      </label>
      <label className="grid gap-1 text-xs font-semibold text-zinc-400 sm:col-span-2">
        Bank name
        <input {...field('bankName')} required maxLength={100} placeholder="e.g. HDFC Bank" />
      </label>
      <label className="grid gap-1 text-xs font-semibold text-zinc-400">
        Account number
        <input
          {...field('accountNumber')}
          required
          inputMode="numeric"
          autoComplete="off"
          maxLength={22}
          placeholder="9–18 digits"
        />
      </label>
      <label className="grid gap-1 text-xs font-semibold text-zinc-400">
        Re-enter account number
        <input
          {...field('accountNumber2')}
          required
          inputMode="numeric"
          autoComplete="off"
          maxLength={22}
          onPaste={(event) => event.preventDefault()}
        />
      </label>
      <label className="grid gap-1 text-xs font-semibold text-zinc-400">
        IFSC code
        <input
          {...field('ifsc')}
          required
          maxLength={11}
          autoComplete="off"
          placeholder="e.g. HDFC0001234"
          className={cn(fieldClass, 'w-full uppercase')}
        />
      </label>
      <label className="grid gap-1 text-xs font-semibold text-zinc-400">
        PAN
        <input
          {...field('pan')}
          required
          maxLength={10}
          autoComplete="off"
          placeholder="e.g. ABCDE1234F"
          className={cn(fieldClass, 'w-full uppercase')}
        />
      </label>
      <p className="text-[12px] text-zinc-500 sm:col-span-2">
        PAN is needed for tax (TDS) on royalty payments. The account number and PAN are stored encrypted.
      </p>
    </div>
  );
}

/**
 * Request payment of the whole balance. Asks for bank details the first
 * time (or when "Change" is chosen); otherwise confirms the saved account.
 */
export function RequestPaymentDialog({
  payouts,
  open,
  onOpenChange,
}: {
  payouts: MyPayouts;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const refresh = useRefreshFinance();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const incomplete = !!payouts.account && !payouts.account.complete;
  const showForm = editing || !payouts.account || incomplete;

  const reset = () => {
    setEditing(false);
    setForm(EMPTY);
    setError(null);
  };
  const close = () => {
    if (busy) return;
    reset();
    onOpenChange(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (showForm) {
      const problem = bankFormError(form);
      if (problem) return setError(problem);
    }
    setError(null);
    setBusy(true);
    try {
      if (showForm) await financeApi.saveAccount(toInput(form));
      const request = await financeApi.requestPayout();
      toast.success(`Payment of ${formatInr(request.amount)} requested (${request.reference}).`);
      setBusy(false);
      reset();
      onOpenChange(false);
    } catch (err) {
      setBusy(false);
      setError(getErrorMessage(err, 'Could not request the payment. Please try again.'));
    } finally {
      await refresh();
    }
  };

  const amount = formatInr(payouts.balance);

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>
              {incomplete
                ? 'Add your PAN'
                : showForm
                  ? payouts.account
                    ? 'Change your bank account'
                    : 'Add your bank account'
                  : `Request ${amount}`}
            </DialogTitle>
            <DialogDescription>
              {incomplete
                ? 'PAN is now needed for tax (TDS) on royalty payments. Please enter your bank details again with your PAN.'
                : showForm
                ? 'We send your payment here. You only do this once; next time your request goes straight through.'
                : 'Your whole balance is sent to the account below. We’ll email you when it’s on its way.'}
            </DialogDescription>
          </DialogHeader>

          <div className="my-4">
            {showForm ? (
              <BankFields form={form} onChange={setForm} disabled={busy} />
            ) : payouts.account ? (
              <div className="flex items-start gap-3 rounded-xl border border-border bg-zinc-900/50 p-4">
                <span className="grid h-10 w-10 shrink-0 place-content-center rounded-lg bg-violet-500/10 text-violet-400">
                  <Landmark className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <b className="block truncate">{payouts.account.bankName}</b>
                  <span className="text-zinc-400">
                    {payouts.account.holderName} · ending {payouts.account.last4} · {payouts.account.ifsc} · PAN
                    ending {payouts.account.panLast4}
                  </span>
                </div>
                <button
                  type="button"
                  className="text-sm font-semibold text-violet-300 hover:text-violet-200"
                  onClick={() => setEditing(true)}
                  disabled={busy}
                >
                  Change
                </button>
              </div>
            ) : null}
            {error ? (
              <p role="alert" className="mt-3 text-sm text-red-400">
                {error}
              </p>
            ) : null}
          </div>

          <DialogFooter className="flex justify-end gap-2">
            <button type="button" className={ghostButton} onClick={close} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className={primaryButton} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {showForm ? `Save & request ${amount}` : `Request ${amount}`}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Change the saved bank account without requesting anything. */
export function EditBankAccountDialog({
  open,
  onOpenChange,
  hasAccount,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasAccount: boolean;
}) {
  const refresh = useRefreshFinance();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setForm(EMPTY);
    setError(null);
    onOpenChange(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = bankFormError(form);
    if (problem) return setError(problem);
    setError(null);
    setBusy(true);
    try {
      const account = await financeApi.saveAccount(toInput(form));
      toast.success(`Bank account ending ${account.last4} saved.`);
      setBusy(false);
      setForm(EMPTY);
      onOpenChange(false);
      await refresh();
    } catch (err) {
      setBusy(false);
      setError(getErrorMessage(err, 'Could not save the bank account. Please try again.'));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent>
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>{hasAccount ? 'Change your bank account' : 'Add your bank account'}</DialogTitle>
            <DialogDescription>
              Future payments go to this account. A request already in progress keeps the account it was made with.
            </DialogDescription>
          </DialogHeader>
          <div className="my-4">
            <BankFields form={form} onChange={setForm} disabled={busy} />
            {error ? (
              <p role="alert" className="mt-3 text-sm text-red-400">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter className="flex justify-end gap-2">
            <button type="button" className={ghostButton} onClick={close} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className={primaryButton} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Save bank account
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Shown when the balance is under the minimum transfer. */
export function MinimumDialog({
  open,
  onOpenChange,
  balance,
  minimum,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  balance: number;
  minimum: number;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Minimum transfer {formatInr(minimum)}</DialogTitle>
          <DialogDescription>
            You have {formatInr(balance)} to withdraw. Earn {formatInr(Math.max(0, minimum - balance))} more and you can
            request a payment. Your earnings stay safe in your account until then.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex justify-end">
          <button type="button" className={primaryButton} onClick={() => onOpenChange(false)}>
            OK, got it
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
