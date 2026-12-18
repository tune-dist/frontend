import { describe, expect, it } from 'vitest';
import { bankFormError } from './bank-form';

const ok = {
  holderName: 'Nishad Soni',
  bankName: 'HDFC Bank',
  accountNumber: '5010 0012 345678',
  accountNumber2: '50100012345678',
  ifsc: 'hdfc0001234',
  pan: 'abcde1234f',
};

describe('bank account form', () => {
  it('accepts a valid account (spaces in the number, lower-case IFSC)', () => {
    expect(bankFormError(ok)).toBeNull();
  });

  it('explains the first problem', () => {
    expect(bankFormError({ ...ok, holderName: ' ' })).toMatch(/holder/);
    expect(bankFormError({ ...ok, accountNumber: '1234', accountNumber2: '1234' })).toMatch(/9–18 digits/);
    expect(bankFormError({ ...ok, accountNumber2: '50100012345679' })).toMatch(/don’t match/);
    expect(bankFormError({ ...ok, ifsc: 'HDFC1001234' })).toMatch(/IFSC/);
    expect(bankFormError({ ...ok, pan: '' })).toMatch(/PAN/);
    expect(bankFormError({ ...ok, pan: 'ABCD12345F' })).toMatch(/PAN/);
  });
});
