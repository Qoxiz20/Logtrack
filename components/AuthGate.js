'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { canUseWheels } from '@/lib/access';
import { Skeleton, Button } from '@/components/ui';

// Wraps every page. Not logged in -> login page. Logged in but not allowed -> "no access".
export default function AuthGate({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const open = pathname === '/login' || pathname === '/';
  const [state, setState] = useState(open ? 'ok' : 'checking');

  useEffect(() => {
    if (open) { setState('ok'); return; }
    let cancelled = false;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.replace('/login'); return; }
      const { data: { user } } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!user) { router.replace('/login'); return; }
      setState(canUseWheels(user) ? 'ok' : 'denied');
    })();
    return () => { cancelled = true; };
  }, [pathname, open, router]);

  if (state === 'checking') {
    return (
      <div className="min-h-dvh px-4 pt-8 max-w-md mx-auto space-y-4">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    );
  }
  if (state === 'denied') {
    return (
      <div className="min-h-dvh bg-canvas flex items-center justify-center px-4">
        <div className="bg-white border border-line rounded-2xl p-6 max-w-sm w-full text-center">
          <h1 className="text-xl font-bold text-ink">No access to LHG Wheels</h1>
          <p className="text-sm text-muted mt-2 normal-case">Your login hasn’t been given access to LHG Wheels. If you need it, please ask Liau.</p>
          <Button full className="mt-5" onClick={async () => { await supabase.auth.signOut(); router.replace('/login'); }}>
            Log out
          </Button>
        </div>
      </div>
    );
  }
  return children;
}
