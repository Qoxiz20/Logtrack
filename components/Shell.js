'use client';

import Link from 'next/link';
import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { Icon } from '@/components/Icons';
import { BackLink } from '@/components/ui';

// Page frame: left tabs on tablet/computer, bottom bar on phones (the last phone tab, "More", holds Team and Log out).
const ITEMS = [
  { key: 'home', label: 'Home', href: '/home', icon: 'home', match: (p) => p.startsWith('/home') },
  { key: 'logs', label: 'Lorry', href: '/dashboard', icon: 'truck', match: (p) => p.startsWith('/dashboard') || p.startsWith('/log/') || p.startsWith('/new-log') },
  { key: 'containers', label: 'Containers', href: '/containers', icon: 'box', match: (p) => p.startsWith('/containers') },
  { key: 'reports', label: 'Reports', href: '/rewards', icon: 'chart', match: (p) => p.startsWith('/rewards') },
  { key: 'team', label: 'Team', href: '/people', icon: 'person', match: (p) => p.startsWith('/people') },
];
const PHONE_MAIN = ['home', 'logs', 'containers', 'reports'];

export default function Shell({ title, subtitle, back, backLabel, actions, children }) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const logout = async () => { await supabase.auth.signOut(); router.replace('/login'); };

  const side = (active) =>
    `h-11 flex items-center gap-3 px-3 rounded-xl text-[15px] font-semibold ${active ? 'bg-pine-soft text-pine-dark' : 'text-ink hover:bg-canvas'}`;
  const tab = (active) =>
    `flex-1 h-[60px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? 'text-pine' : 'text-muted'}`;

  const phoneItems = PHONE_MAIN.map((k) => ITEMS.find((i) => i.key === k));
  const teamActive = ITEMS.find((i) => i.key === 'team').match(pathname);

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

      {/* "More" sheet (phones): Team and Log out */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-40" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-x-3 bg-white border border-line rounded-2xl p-2 shadow-lg"
               style={{ bottom: 'calc(88px + env(safe-area-inset-bottom))' }} onClick={(e) => e.stopPropagation()}>
            <Link href="/people" onClick={() => setMoreOpen(false)} className="min-h-[52px] flex items-center gap-3 px-3 rounded-xl text-[15px] font-semibold">
              <Icon name="person" className="w-6 h-6" />Team
            </Link>
            <button onClick={logout} className="min-h-[52px] w-full flex items-center gap-3 px-3 rounded-xl text-[15px] font-semibold text-rose">
              <Icon name="logout" className="w-6 h-6" />Log out
            </button>
          </div>
        </div>
      )}

      {/* Bottom bar (phones) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white border-t border-line flex items-start px-1 pt-2"
           style={{ paddingBottom: 'env(safe-area-inset-bottom)', height: 'calc(76px + env(safe-area-inset-bottom))' }}>
        {phoneItems.map((i) => (
          <Link key={i.key} href={i.href} className={tab(i.match(pathname))} onClick={() => setMoreOpen(false)}>
            <Icon name={i.icon} className="w-[26px] h-[26px]" />{i.label}
          </Link>
        ))}
        <button onClick={() => setMoreOpen((v) => !v)} className={tab(moreOpen || teamActive)} aria-expanded={moreOpen}>
          <svg viewBox="0 0 24 24" className="w-[26px] h-[26px]" aria-hidden="true"><path d="M5 12 H5.1 M12 12 H12.1 M19 12 H19.1" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" /></svg>
          More
        </button>
      </nav>
    </div>
  );
}
