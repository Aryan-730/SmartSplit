const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Parses a Date or string as UTC.
 * Strings without a timezone offset (e.g. "2026-12-24T15:30:00" or "2026-12-24")
 * are explicitly treated as UTC by appending "Z".
 */
export function parseAsUTC(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return new Date(`${str}T00:00:00Z`);
  }
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(str)) {
    return new Date(`${str.replace(' ', 'T')}Z`);
  }
  return new Date(str);
}

/** Returns YYYY-MM-DD in Asia/Kolkata (IST) for reliable date grouping. */
export function formatDateKeyIST(value) {
  const d = parseAsUTC(value);
  if (!d || Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function formatTimeIST(value) {
  const d = parseAsUTC(value);
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
  });
}
