'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { Icon } from '@/components/Icons';
import { BackLink } from '@/components/ui';

// Page frame: left tabs on tablet/computer, bottom bar on phones (raised "New log" button in the middle).
const ITEMS = [
  { key: 'logs', label: 'Logs', href: '/dashboard', icon: 'truck', match: (p) => p.startsWith('/dashboard') || p.startsWith('/log/') },
  { key: 'new', label: 'New log', href: '/new-log', icon: 'plus', match: (p) => p.startsWith('/new-log') },
  { key: 'reports', label: 'Reports', href: '/rewards', icon: 'chart', match: (p) => p.startsWith('/rewards') },
  { key: 'team', label: 'Team', href: '/people', icon: 'person', match: (p) => p.startsWith('/people') },
];

export default function Shell({ title, subtitle, back, backLabel, actions, children }) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const logout = async () => { await supabase.auth.signOut(); router.replace('/login'); };

  const side = (active) =>
    `h-11 flex items-center gap-3 px-3 rounded-xl text-[15px] font-semibold ${active ? 'bg-pine-soft text-pine-dark' : 'text-ink hover:bg-canvas'}`;
  const tab = (active) =>
    `flex-1 h-[60px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? 'text-pine' : 'text-muted'}`;

  const phoneOrder = ['logs', 'reports', 'new', 'team'].map((k) => ITEMS.find((i) => i.key === k));

  return (
    <div className="min-h-dvh md:flex">
      {/* Left tabs (tablet / computer) */}
      <nav className="hidden md:flex w-[232px] shrink-0 sticky top-0 h-dvh flex-col gap-1 bg-white border-r border-line px-3 py-5">
        <div className="flex items-center gap-2.5 px-3 pb-5">
          <Icon name="truck" className="w-8 h-8" patch="fill-gold-patch" />
          <div><div className="text-[17px] font-bold leading-tight">LHG Wheels</div><div className="text-xs text-muted">Dispatch</div></div>
        </div>
        {ITEMS.map((i) => (
          <Link key={i.key} href={i.href} className={side(i.match(pathname))}>
            <Icon name={i.icon} className="w-[22px] h-[22px]" />{i.label}
          </Link>
        ))}
        <div className="flex-1" />
        <button onClick={logout} className={`${side(false)} text-rose w-full`}>
          <Icon name="logout" className="w-[22px] h-[22px]" />Log out
        </button>
      </nav>

      {/* Content */}
      <main className="flex-1 min-w-0 px-4 md:px-8 pt-5 md:pt-7 pb-[120px] md:pb-10" style={{ paddingTop: 'max(1.25rem, env(safe-area-inset-top))' }}>
        <div className="max-w-3xl mx-auto md:mx-0 space-y-4">
          {back && <div className="-mb-2"><BackLink href={back}>{backLabel || 'Back'}</BackLink></div>}
          {title && (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-[26px] md:text-2xl font-bold md:font-semibold leading-tight">{title}</h1>
                {subtitle && <p className="text-[13px] text-muted mt-1">{subtitle}</p>}
              </div>
              {actions}
            </div>
          )}
          {children}
        </div>
      </main>

      {/* Bottom bar (phones) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line flex items-start px-1 pt-2"
           style={{ paddingBottom: 'env(safe-area-inset-bottom)', height: 'calc(76px + env(safe-area-inset-bottom))' }}>
        {phoneOrder.map((i) => {
          const active = i.match(pathname);
          if (i.key === 'new') {
            return (
              <Link key={i.key} href={i.href} className={`${tab(true)} relative justify-end`}>
                <span className="absolute -top-[26px] w-[60px] h-[60px] rounded-full bg-pine border-4 border-white shadow-md flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true"><path d="M12 5 V19 M5 12 H19" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>
                </span>
                {i.label}
              </Link>
            );
          }
          return (
            <Link key={i.key} href={i.href} className={tab(active)}>
              <Icon name={i.icon} className="w-[26px] h-[26px]" />{i.label}
            </Link>
          );
        })}
        <button onClick={logout} className={tab(false)}>
          <Icon name="logout" className="w-[26px] h-[26px]" />Log out
        </button>
      </nav>
    </div>
  );
}
