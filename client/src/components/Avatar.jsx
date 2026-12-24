const PALETTE = [
  { bg: '#CCFBF1', fg: '#0F766E' }, // teal
  { bg: '#FEF3C7', fg: '#B45309' }, // marigold
  { bg: '#E0E7FF', fg: '#3730A3' }, // indigo
  { bg: '#FCE7F3', fg: '#BE185D' }, // plum/rose
  { bg: '#DBEAFE', fg: '#1D4ED8' }, // slate blue
  { bg: '#EDE9FE', fg: '#6D28D9' }, // violet
  { bg: '#FFEDD5', fg: '#C2410C' }, // terracotta
  { bg: '#DCFCE7', fg: '#166534' }, // sage
];

function hashString(str = '') {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function Avatar({ name = '?', src = '', size = 'md' }) {
  const sizes = {
    sm: 'h-7 w-7 text-[11px]',
    md: 'h-10 w-10 text-xs',
    lg: 'h-14 w-14 text-lg',
  };
  const initials = String(name)
    .trim()
    .split(/\s+/)
    .map((p) => p[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?';

  const tone = PALETTE[hashString(String(name).toLowerCase()) % PALETTE.length];

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${sizes[size] || sizes.md} shrink-0 rounded-full object-cover border border-[var(--ss-border)]`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizes[size] || sizes.md} inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold`}
      style={{ backgroundColor: tone.bg, color: tone.fg }}
    >
      {initials}
    </span>
  );
}
