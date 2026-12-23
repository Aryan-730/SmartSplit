/**
 * Money helpers for INR stored strictly as integer paise.
 * 1 INR = 100 paise.
 */

export function assertIntegerPaise(value, label = 'amountPaise') {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer in paise`);
  }
}

export function assertPositiveIntegerPaise(value, label = 'amountPaise') {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer in paise`);
  }
}

/**
 * Converts a rupee input (number or string like "125.50") to integer paise.
 * Rejects more than 2 decimal places or non-positive/invalid values.
 */
export function rupeesToPaise(input) {
  const str = String(input).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    throw new Error('Amount must be a valid number with at most 2 decimal places');
  }
  const [rupeesPart, paisePart = ''] = str.split('.');
  const paise = Number(rupeesPart) * 100 + Number(paisePart.padEnd(2, '0'));
  if (!Number.isSafeInteger(paise) || paise <= 0) {
    throw new Error('Amount must be greater than 0');
  }
  return paise;
}

/**
 * Formats integer paise to INR string, e.g. 12550 -> "₹125.50", 20000 -> "₹200".
 */
export function formatINR(paise) {
  assertIntegerPaise(paise, 'paise');
  const isWhole = paise % 100 === 0;
  const rupees = paise / 100;
  return `₹${rupees.toLocaleString('en-IN', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Splits totalPaise equally among memberIds, distributing leftover paise
 * (+1 paise each to the first `remainder` members) so shares strictly sum to totalPaise.
 *
 * Returns Array<{ userId: string, amountPaise: number }>.
 */
export function computeEqualSplit(totalPaise, memberIds) {
  assertPositiveIntegerPaise(totalPaise, 'totalPaise');
  if (!Array.isArray(memberIds) || memberIds.length === 0) {
    throw new Error('At least one member is required to split an expense');
  }

  const uniqueIds = [...new Set(memberIds.map((id) => String(id)))];
  if (uniqueIds.length !== memberIds.length) {
    throw new Error('Duplicate member IDs are not allowed in split');
  }

  const count = uniqueIds.length;
  const baseShare = Math.floor(totalPaise / count);
  const remainder = totalPaise - baseShare * count;

  return uniqueIds.map((userId, index) => ({
    userId,
    amountPaise: baseShare + (index < remainder ? 1 : 0),
  }));
}

/**
 * Validates and normalizes a custom split.
 * If exact amounts are omitted (all null/undefined), falls back to equal split among selected members.
 * Otherwise ensures every share is a non-negative integer and the sum equals totalPaise.
 */
export function computeCustomSplit(totalPaise, entries) {
  assertPositiveIntegerPaise(totalPaise, 'totalPaise');
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('At least one member must be selected for a custom split');
  }

  const uniqueIds = [...new Set(entries.map((e) => String(e.userId)))];
  if (uniqueIds.length !== entries.length) {
    throw new Error('Duplicate member IDs are not allowed in custom split');
  }

  const hasExactAmounts = entries.some(
    (e) => e.amountPaise !== undefined && e.amountPaise !== null
  );

  if (!hasExactAmounts) {
    return computeEqualSplit(totalPaise, uniqueIds);
  }

  const normalized = entries.map((e) => {
    assertIntegerPaise(e.amountPaise, `amountPaise for user ${e.userId}`);
    return { userId: String(e.userId), amountPaise: e.amountPaise };
  });

  const sum = normalized.reduce((acc, s) => acc + s.amountPaise, 0);
  if (sum !== totalPaise) {
    throw new Error(
      `Custom split total (${sum} paise) must equal expense total (${totalPaise} paise)`
    );
  }

  return normalized;
}
