'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Icon, Chevron } from '@/components/Icons';

// Shared look (same as LHG Journey). Screens use these instead of repeating classes.

export const inputCls =
  'w-full min-h-[44px] px-3 rounded-md border border-line bg-white text-ink placeholder:text-muted/70 focus:outline-none focus:border-pine disabled:bg-canvas disabled:text-muted';

const BTN = {
  primary: 'bg-pine text-white hover:bg-pine-dark',
  secondary: 'bg-white text-ink border border-line hover:bg-canvas',
  danger: 'bg-white text-rose border border-line hover:bg-rose-soft',
  ghost: 'bg-transparent text-pine hover:bg-pine-soft',
};

export function Button({ variant = 'primary', busy = false, busyLabel = 'Saving…', full = false, className = '', children, disabled, ...rest }) {
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      className={`min-h-[48px] px-5 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${BTN[variant]} ${full ? 'w-full' : ''} ${className}`}
    >
      {busy ? busyLabel : children}
    </button>
  );
}

// A link that looks like the primary button (e.g. "New log", "Add shipment").
export function ButtonLink({ href, children, className = '' }) {
  return (
    <Link href={href} className={`min-h-[48px] px-5 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-2 bg-pine text-white hover:bg-pine-dark shrink-0 ${className}`}>
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true"><path d="M12 5 V19 M5 12 H19" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>
      {children}
    </Link>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="block text-sm font-medium text-ink mb-1">{label}</span>}
      {children}
      {hint && <span className="block text-xs text-muted mt-1">{hint}</span>}
    </label>
  );
}

const TONES = {
  amber: 'bg-amber-soft text-amber-ink',
  rose: 'bg-rose-soft text-rose-ink',
  sky: 'bg-sky-soft text-sky-ink',
  pine: 'bg-pine-soft text-pine-dark',
};
const TONE_ICON = { amber: 'warning', rose: 'warning', sky: 'flag', pine: 'check' };

// Soft strip inside the content for warnings / problems (never a bright banner).
export function Highlight({ tone = 'amber', icon, children, className = '' }) {
  return (
    <div className={`flex items-start gap-3 rounded-xl px-4 py-3 text-sm font-medium normal-case ${TONES[tone]} ${className}`}>
      <Icon name={icon || TONE_ICON[tone]} className="w-5 h-5 mt-px" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Badge({ tone = 'pine', children }) {
  return <span className={`inline-block text-xs font-semibold rounded-full px-3 py-1 whitespace-nowrap ${TONES[tone]}`}>{children}</span>;
}

export function BackLink({ href, children }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 min-h-[44px] text-pine text-[15px] font-semibold">
      <Chevron dir="left" className="w-4 h-4" />
      {children}
    </Link>
  );
}

export function Skeleton({ className = 'h-16' }) {
  return <div className={`rounded-2xl bg-ink/10 animate-pulse ${className}`} />;
}

export function SkeletonList({ rows = 3 }) {
  return <div className="space-y-4">{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>;
}

export function Card({ className = '', children, ...rest }) {
  return <div {...rest} className={`bg-white border border-line rounded-2xl p-4 ${className}`}>{children}</div>;
}

// "Are you sure?" pop-up. Replaces the browser's confirm().
export function ConfirmDialog({ open, title, message, confirmLabel = 'Yes', cancelLabel = 'Cancel', danger = false, busy = false, onConfirm, onCancel }) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (e.key === 'Escape') onCancel?.(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center px-4 bg-ink/50" onClick={onCancel} role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl p-5 w-full max-w-sm pop" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {message && <p className="text-sm text-muted mt-2 normal-case">{message}</p>}
        <div className="mt-5 flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>{cancelLabel}</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} busy={busy} busyLabel="Please wait…">{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}
