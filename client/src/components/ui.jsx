import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';

export function Card({ className = '', children }) {
  return <div className={`ss-card rounded-xl p-4 ${className}`}>{children}</div>;
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}) {
  const styles = {
    primary: 'bg-[var(--ss-primary)] hover:bg-[var(--ss-primary-hover)] text-white dark:text-[#0b1212]',
    secondary:
      'bg-[var(--ss-card)] border border-[var(--ss-border)] text-[var(--ss-text)] hover:bg-[var(--ss-surface)]',
    success: 'bg-[var(--ss-green)] hover:brightness-95 text-white dark:text-[#0b1212]',
    danger: 'bg-[var(--ss-coral-soft)] border border-[var(--ss-coral)]/20 hover:brightness-95 text-[var(--ss-coral)]',
    ghost: 'bg-transparent text-[var(--ss-muted)] hover:bg-[var(--ss-surface)] hover:text-[var(--ss-text)]',
  };
  return (
    <button
      className={`ss-tap ss-interactive inline-flex items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Input({ label, error, className = '', ...props }) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="text-xs font-medium text-[var(--ss-text)]">{label}</span>
      )}
      <input
        className={`ss-tap w-full rounded-lg border border-[var(--ss-border)] bg-[var(--ss-card)] px-3.5 text-sm text-[var(--ss-text)] placeholder:text-[var(--ss-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ss-primary)] focus:border-[var(--ss-primary)] ${className}`}
        {...props}
      />
      {error && <span className="text-xs text-[var(--ss-coral)]">{error}</span>}
    </label>
  );
}

export function Badge({ tone = 'neutral', children }) {
  const tones = {
    neutral: { bg: 'var(--ss-surface)', color: 'var(--ss-muted)', icon: null },
    green: { bg: 'var(--ss-green-soft)', color: 'var(--ss-green)', icon: CheckCircle2 },
    coral: { bg: 'var(--ss-coral-soft)', color: 'var(--ss-coral)', icon: AlertCircle },
    amber: { bg: 'var(--ss-amber-soft)', color: 'var(--ss-amber)', icon: Clock },
    indigo: { bg: 'var(--ss-primary-soft)', color: 'var(--ss-primary)', icon: null },
  };
  const cfg = tones[tone] || tones.neutral;
  const Icon = cfg.icon;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium"
      style={{ backgroundColor: cfg.bg, color: cfg.color }}
    >
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Alert({ type = 'info', children }) {
  const map = {
    error: { bg: 'var(--ss-coral-soft)', color: 'var(--ss-coral)', Icon: AlertCircle },
    success: { bg: 'var(--ss-green-soft)', color: 'var(--ss-green)', Icon: CheckCircle2 },
    warning: { bg: 'var(--ss-amber-soft)', color: 'var(--ss-amber)', Icon: Clock },
    info: { bg: 'var(--ss-primary-soft)', color: 'var(--ss-primary)', Icon: CheckCircle2 },
  };
  const { bg, color, Icon } = map[type] || map.info;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg px-3.5 py-3 text-xs font-medium"
      style={{ backgroundColor: bg, color }}
    >
      <Icon className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
