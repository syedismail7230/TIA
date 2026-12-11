import assert from 'node:assert/strict';
import test from 'node:test';
import { getHashPackPricing } from '../../src/lib/finance/hash-ledger';

test('computes progressive bulk discounts accurately for hash packs', () => {
  const one = getHashPackPricing(1);
  assert.equal(one.finalAmount, 99);
  assert.equal(one.discountPct, 0);

  const five = getHashPackPricing(5);
  assert.equal(five.baseTotal, 495);
  assert.equal(five.discountPct, 10);
  assert.equal(five.finalAmount, 445);

  const fifteen = getHashPackPricing(15);
  assert.equal(fifteen.discountPct, 15);

  const thirtyFive = getHashPackPricing(35);
  assert.equal(thirtyFive.discountPct, 25);

  const fifty = getHashPackPricing(50);
  assert.equal(fifty.discountPct, 35);
});
