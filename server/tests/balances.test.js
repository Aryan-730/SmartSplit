import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getAmountOwed,
  getMaxPayableAmount,
  getUserRoomBalances,
} from '../src/utils/balances.js';

describe('balance engine', () => {
  it('nets expenses pairwise between two members', () => {
    const expenses = [
      {
        paidBy: 'aryan',
        isDeleted: false,
        amountPaise: 10000,
        splits: [
          { userId: 'aryan', amountPaise: 5000 },
          { userId: 'mayur', amountPaise: 5000 },
        ],
      },
      {
        paidBy: 'mayur',
        isDeleted: false,
        amountPaise: 4000,
        splits: [
          { userId: 'aryan', amountPaise: 2000 },
          { userId: 'mayur', amountPaise: 2000 },
        ],
      },
    ];

    // Mayur owes Aryan 5000 - 2000 = 3000 paise
    assert.equal(getAmountOwed('mayur', 'aryan', expenses, []), 3000);
    assert.equal(getAmountOwed('aryan', 'mayur', expenses, []), 0);

    const mayurView = getUserRoomBalances('mayur', expenses, []);
    assert.equal(mayurView.totalYouOwePaise, 3000);
    assert.equal(mayurView.totalOwedToYouPaise, 0);
    assert.equal(mayurView.netPositionPaise, -3000);
  });

  it('ignores deleted expenses', () => {
    const expenses = [
      {
        paidBy: 'aryan',
        isDeleted: true,
        amountPaise: 10000,
        splits: [
          { userId: 'aryan', amountPaise: 5000 },
          { userId: 'mayur', amountPaise: 5000 },
        ],
      },
    ];
    assert.equal(getAmountOwed('mayur', 'aryan', expenses, []), 0);
  });

  it('only changes balances on confirmed payments, never pending/disputed/cancelled', () => {
    const expenses = [
      {
        paidBy: 'aryan',
        isDeleted: false,
        amountPaise: 20000,
        splits: [
          { userId: 'aryan', amountPaise: 10000 },
          { userId: 'mayur', amountPaise: 10000 },
        ],
      },
    ];

    const payments = [
      { fromUserId: 'mayur', toUserId: 'aryan', amountPaise: 3000, status: 'pending' },
      { fromUserId: 'mayur', toUserId: 'aryan', amountPaise: 2000, status: 'disputed' },
      { fromUserId: 'mayur', toUserId: 'aryan', amountPaise: 1000, status: 'cancelled' },
    ];

    // Balance unchanged because none are confirmed
    assert.equal(getAmountOwed('mayur', 'aryan', expenses, payments), 10000);
    // Max payable subtracts pending outgoing payments (10000 - 3000 = 7000)
    assert.equal(getMaxPayableAmount('mayur', 'aryan', expenses, payments), 7000);

    // Once a payment is confirmed, balance decreases
    payments.push({
      fromUserId: 'mayur',
      toUserId: 'aryan',
      amountPaise: 4000,
      status: 'confirmed',
    });
    assert.equal(getAmountOwed('mayur', 'aryan', expenses, payments), 6000);
    assert.equal(getMaxPayableAmount('mayur', 'aryan', expenses, payments), 3000);
  });
});
