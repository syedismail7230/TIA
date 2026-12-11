import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decryptBankAccountNumber,
  encryptBankAccountNumber,
  maskAccountNumber,
  serializeBankAccount,
  validateAccountNumberFormat,
  validateIfscFormat,
  validatePanFormat,
  validateUpiFormat,
} from '../../src/lib/finance/razorpay-bank';

test('validates Indian IFSC, PAN, account number, and UPI formats strictly', () => {
  assert.equal(validateIfscFormat('HDFC0000128'), true);
  assert.equal(validateIfscFormat('SBIN0000300'), true);
  assert.equal(validateIfscFormat('INVALID123'), false);
  assert.equal(validateIfscFormat('HDFC1000128'), false);

  assert.equal(validatePanFormat('ABCDE1234F'), true);
  assert.equal(validatePanFormat('ABC12345F'), false);

  assert.equal(validateAccountNumberFormat('50100482910482'), true);
  assert.equal(validateAccountNumberFormat('12345'), false);

  assert.equal(validateUpiFormat('creator@okhdfcbank'), true);
  assert.equal(validateUpiFormat('not-a-upi'), false);
});

test('encrypts and decrypts bank account numbers with AES-256-GCM without exposing plaintext in serialized responses', () => {
  const plain = '50100482910482';
  const encrypted = encryptBankAccountNumber(plain);
  assert.notEqual(encrypted, plain);
  assert.equal(decryptBankAccountNumber(encrypted), plain);

  const masked = maskAccountNumber(plain);
  assert.equal(masked.endsWith('0482'), true);
  assert.equal(masked.includes('5010'), false);

  const serialized = serializeBankAccount({
    id: 'bank-1',
    creatorId: 'creator-1',
    accountHolderName: 'Syed Ismail',
    bankName: 'HDFC Bank',
    branchName: 'Richmond Road',
    branchCity: 'Bengaluru',
    branchState: 'Karnataka',
    accountNumberMasked: masked,
    accountNumberLast4: '0482',
    accountNumberEncrypted: encrypted,
    ifscCode: 'HDFC0000128',
    accountType: 'SAVINGS',
    upiId: 'syed@okhdfcbank',
    panNumber: 'ABCDE1234F',
    verificationStatus: 'VERIFIED',
    verificationMethod: 'RAZORPAY_REVERSE_PENNY_DROP',
    verifiedAt: new Date('2026-12-11T05:00:00Z'),
  });

  assert.ok(serialized);
  assert.equal('accountNumberEncrypted' in serialized, false);
  assert.equal(serialized.verified, true);
  assert.equal(serialized.failureReason, null);
  assert.equal(serialized.accountNumberLast4, '0482');
});

test('marks PENDING and FAILED bank attempts as unverified and preserves failureReason', () => {
  const encrypted = encryptBankAccountNumber('50100482910482');
  const masked = maskAccountNumber('50100482910482');

  const pending = serializeBankAccount({
    id: 'bank-pending',
    creatorId: 'creator-1',
    accountHolderName: 'Syed Ismail',
    bankName: 'HDFC Bank',
    accountNumberMasked: masked,
    accountNumberLast4: '0482',
    accountNumberEncrypted: encrypted,
    ifscCode: 'HDFC0000128',
    accountType: 'SAVINGS',
    verificationStatus: 'PENDING',
  });
  assert.ok(pending);
  assert.equal(pending.verified, false);
  assert.equal(pending.verificationStatus, 'PENDING');
  assert.equal(pending.failureReason, null);

  const failed = serializeBankAccount({
    id: 'bank-failed',
    creatorId: 'creator-1',
    accountHolderName: 'Syed Ismail',
    bankName: 'HDFC Bank',
    accountNumberMasked: masked,
    accountNumberLast4: '0482',
    accountNumberEncrypted: encrypted,
    ifscCode: 'HDFC0000128',
    accountType: 'SAVINGS',
    verificationStatus: 'FAILED',
    failureReason: 'Payment failed due to insufficient balance in bank account.',
  });
  assert.ok(failed);
  assert.equal(failed.verified, false);
  assert.equal(failed.verificationStatus, 'FAILED');
  assert.equal(failed.failureReason, 'Payment failed due to insufficient balance in bank account.');
  assert.equal('accountNumberEncrypted' in failed, false);
});
