import type { PayoutAccountInput } from '@/lib/api/finance';

/** Bank account form used when an artist requests a payment. */

export interface BankFormState extends PayoutAccountInput {
  accountNumber2: string;
}

export const EMPTY_BANK_FORM: BankFormState = {
  holderName: '',
  bankName: '',
  accountNumber: '',
  accountNumber2: '',
  ifsc: '',
  pan: '',
};

const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const ACCOUNT = /^\d{9,18}$/;
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const digits = (value: string) => value.replace(/[\s-]/g, '');

/** First problem with the form, in plain words; null when it can be sent. */
export function bankFormError(form: BankFormState): string | null {
  const account = digits(form.accountNumber);
  if (form.holderName.trim().length < 2) return 'Enter the account holder’s name, exactly as in your bank.';
  if (form.bankName.trim().length < 2) return 'Enter your bank’s name.';
  if (!ACCOUNT.test(account)) return 'Account number must be 9–18 digits.';
  if (account !== digits(form.accountNumber2)) {
    return 'The two account numbers don’t match. Please check and type again.';
  }
  if (!IFSC.test(form.ifsc.trim().toUpperCase())) return 'IFSC must look like HDFC0001234 (11 characters, 5th is 0).';
  if (!PAN.test(form.pan.trim().toUpperCase())) return 'PAN must look like ABCDE1234F (5 letters, 4 digits, 1 letter).';
  return null;
}

export const toAccountInput = (form: BankFormState): PayoutAccountInput => ({
  holderName: form.holderName.trim(),
  bankName: form.bankName.trim(),
  accountNumber: digits(form.accountNumber),
  ifsc: form.ifsc.trim().toUpperCase(),
  pan: form.pan.trim().toUpperCase(),
});
