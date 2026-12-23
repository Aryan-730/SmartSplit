/**
 * Pairwise net balance engine.
 * Computes balances purely from non-deleted expenses and CONFIRMED payments.
 * Never mutates or relies on stored balances.
 *
 * Sign convention for ledger key `${a}|${b}` where a < b:
 *   positive value => `a` owes `b` that many paise
 *   negative value => `b` owes `a` Math.abs(value) paise
 */

function pairKey(idA, idB) {
  const a = String(idA);
  const b = String(idB);
  return a < b ? { key: `${a}|${b}`, first: a, second: b } : { key: `${b}|${a}`, first: b, second: a };
}

function addDebt(ledger, debtorId, creditorId, amountPaise) {
  const d = String(debtorId);
  const c = String(creditorId);
  if (d === c || amountPaise === 0) return;

  const { key, first } = pairKey(d, c);
  const current = ledger.get(key) || 0;
  // If debtor is `first`, debt increases positive value; otherwise decreases it.
  const next = d === first ? current + amountPaise : current - amountPaise;
  if (next === 0) {
    ledger.delete(key);
  } else {
    ledger.set(key, next);
  }
}

/**
 * Computes raw pairwise net debts across the room.
 *
 * @param {Array} expenses - [{ paidBy, isDeleted, splits: [{ userId, amountPaise }] }]
 * @param {Array} payments - [{ fromUserId, toUserId, amountPaise, status }]
 * @returns {Map<string, number>} Map of `${a}|${b}` (a < b) -> net paise (a owes b if > 0)
 */
export function computePairwiseLedger(expenses = [], payments = []) {
  const ledger = new Map();

  for (const exp of expenses) {
    if (exp.isDeleted) continue;
    const payerId = String(exp.paidBy);
    for (const split of exp.splits || []) {
      const memberId = String(split.userId);
      if (memberId !== payerId && split.amountPaise > 0) {
        addDebt(ledger, memberId, payerId, split.amountPaise);
      }
    }
  }

  for (const pay of payments) {
    if (pay.status !== 'confirmed') continue;
    // If `fromUserId` paid `toUserId`, that reduces `from`'s debt to `to`
    // (equivalently, adds debt in reverse direction: `to` owes `from`).
    addDebt(ledger, pay.toUserId, pay.fromUserId, pay.amountPaise);
  }

  return ledger;
}

/**
 * Computes a user's pending outgoing payment totals keyed by receiverId.
 */
export function computePendingOutgoingMap(userId, payments = []) {
  const uid = String(userId);
  const pendingMap = new Map();

  for (const pay of payments) {
    if (pay.status !== 'pending') continue;
    if (String(pay.fromUserId) === uid) {
      const toId = String(pay.toUserId);
      pendingMap.set(toId, (pendingMap.get(toId) || 0) + pay.amountPaise);
    }
  }

  return pendingMap;
}

/**
 * Returns how much `fromUserId` currently owes `toUserId` based on confirmed records (0 if none).
 */
export function getAmountOwed(fromUserId, toUserId, expenses = [], payments = []) {
  const from = String(fromUserId);
  const to = String(toUserId);
  if (from === to) return 0;

  const ledger = computePairwiseLedger(expenses, payments);
  const { key, first } = pairKey(from, to);
  const net = ledger.get(key) || 0;

  if (from === first) {
    return net > 0 ? net : 0;
  }
  return net < 0 ? Math.abs(net) : 0;
}

/**
 * Computes the maximum payment amount `fromUserId` can record as "Paid to `toUserId`"
 * = currently owed - already pending outgoing payments to that same receiver.
 */
export function getMaxPayableAmount(fromUserId, toUserId, expenses = [], payments = []) {
  const owedPaise = getAmountOwed(fromUserId, toUserId, expenses, payments);
  const pendingMap = computePendingOutgoingMap(fromUserId, payments);
  const pendingPaise = pendingMap.get(String(toUserId)) || 0;
  return Math.max(0, owedPaise - pendingPaise);
}

/**
 * Builds the Room Screen balance view for a specific user.
 */
export function getUserRoomBalances(userId, expenses = [], payments = []) {
  const uid = String(userId);
  const ledger = computePairwiseLedger(expenses, payments);
  const pendingOutgoing = computePendingOutgoingMap(uid, payments);

  const youOwe = [];
  const owedToYou = [];
  let totalYouOwePaise = 0;
  let totalOwedToYouPaise = 0;

  for (const [key, net] of ledger.entries()) {
    const [first, second] = key.split('|');
    if (first !== uid && second !== uid) continue;

    if (first === uid) {
      if (net > 0) {
        const pendingPaise = pendingOutgoing.get(second) || 0;
        youOwe.push({
          userId: second,
          amountPaise: net,
          pendingPaise,
          maxPayablePaise: Math.max(0, net - pendingPaise),
        });
        totalYouOwePaise += net;
      } else {
        const abs = Math.abs(net);
        owedToYou.push({ userId: second, amountPaise: abs });
        totalOwedToYouPaise += abs;
      }
    } else {
      if (net < 0) {
        const abs = Math.abs(net);
        const pendingPaise = pendingOutgoing.get(first) || 0;
        youOwe.push({
          userId: first,
          amountPaise: abs,
          pendingPaise,
          maxPayablePaise: Math.max(0, abs - pendingPaise),
        });
        totalYouOwePaise += abs;
      } else {
        owedToYou.push({ userId: first, amountPaise: net });
        totalOwedToYouPaise += net;
      }
    }
  }

  const totalRoomSpendPaise = expenses
    .filter((e) => !e.isDeleted)
    .reduce((sum, e) => sum + e.amountPaise, 0);

  return {
    totalRoomSpendPaise,
    totalYouOwePaise,
    totalOwedToYouPaise,
    netPositionPaise: totalOwedToYouPaise - totalYouOwePaise,
    youOwe,
    owedToYou,
  };
}
