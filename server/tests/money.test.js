import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  rupeesToPaise,
  formatINR,
  computeEqualSplit,
  computeCustomSplit,
} from '../src/utils/money.js';

describe('money utilities', () => {
  it('converts rupee strings/numbers to integer paise', () => {
    assert.equal(rupeesToPaise('100'), 10000);
    assert.equal(rupeesToPaise('125.5'), 12550);
    assert.equal(rupeesToPaise('125.50'), 12550);
    assert.equal(rupeesToPaise(0.01), 1);
    assert.throws(() => rupeesToPaise('10.123'));
    assert.throws(() => rupeesToPaise('-50'));
    assert.throws(() => rupeesToPaise('0'));
  });

  it('formats paise in INR', () => {
    assert.equal(formatINR(20000), '₹200');
    assert.equal(formatINR(12550), '₹125.50');
    assert.equal(formatINR(10000000), '₹1,00,000');
  });

  it('distributes leftover paise on equal split so sum equals total', () => {
    const split = computeEqualSplit(1000, ['u1', 'u2', 'u3']);
    assert.deepEqual(split, [
      { userId: 'u1', amountPaise: 334 },
      { userId: 'u2', amountPaise: 333 },
      { userId: 'u3', amountPaise: 333 },
    ]);
    const total = split.reduce((s, x) => s + x.amountPaise, 0);
    assert.equal(total, 1000);
  });

  it('handles 100 paise across 7 members', () => {
    const members = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7'];
    const split = computeEqualSplit(100, members);
    assert.equal(split.reduce((s, x) => s + x.amountPaise, 0), 100);
    assert.equal(split[0].amountPaise, 15);
    assert.equal(split[1].amountPaise, 15);
    assert.equal(split[2].amountPaise, 14);
  });

  it('supports custom split equal by default when amounts are omitted', () => {
    const split = computeCustomSplit(1001, [{ userId: 'a' }, { userId: 'b' }]);
    assert.deepEqual(split, [
      { userId: 'a', amountPaise: 501 },
      { userId: 'b', amountPaise: 500 },
    ]);
  });

  it('accepts exact custom amounts that sum to total and rejects mismatch', () => {
    const ok = computeCustomSplit(5000, [
      { userId: 'a', amountPaise: 3000 },
      { userId: 'b', amountPaise: 2000 },
    ]);
    assert.equal(ok.reduce((s, x) => s + x.amountPaise, 0), 5000);

    assert.throws(() =>
      computeCustomSplit(5000, [
        { userId: 'a', amountPaise: 3000 },
        { userId: 'b', amountPaise: 1500 },
      ])
    );
  });
});
