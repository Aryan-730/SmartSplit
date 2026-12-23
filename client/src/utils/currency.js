export function formatINR(paise = 0) {
  const safe = Number.isInteger(paise) ? paise : 0;
  const isWhole = safe % 100 === 0;
  return `₹${(safe / 100).toLocaleString('en-IN', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function rupeesToPaise(input) {
  const str = String(input).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    throw new Error('Enter a valid amount with at most 2 decimal places');
  }
  const [rupees, paise = ''] = str.split('.');
  const total = Number(rupees) * 100 + Number(paise.padEnd(2, '0'));
  if (!Number.isSafeInteger(total) || total <= 0) {
    throw new Error('Amount must be greater than 0');
  }
  return total;
}
