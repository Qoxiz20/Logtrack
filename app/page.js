'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { Skeleton } from '@/components/ui';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      router.replace(session ? '/dashboard' : '/login');
    });
  }, [router]);

  return (
    <div className="min-h-dvh px-4 pt-8 max-w-md mx-auto space-y-4">
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-20" />
    </div>
  );
}
