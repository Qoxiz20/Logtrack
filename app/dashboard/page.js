'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import Shell from '@/components/Shell';
import { Chevron } from '@/components/Icons';
import { Badge, ButtonLink, Highlight, SkeletonList } from '@/components/ui';

// Home = a list of month folders.
export default function Dashboard() {
  const router = useRouter();
  const [months, setMonths] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.replace('/login');
        return;
      }

      const { data, error } = await supabase
        .from('dispatch_logs')
        .select('id, log_date, completed')
        .order('log_date', { ascending: false });

      if (!error && data) {
        // Group logs by "YYYY-MM" on the client — simplest approach without a database view
        const grouped = {};
        data.forEach((log) => {
          const key = log.log_date.slice(0, 7); // "YYYY-MM"
          if (!grouped[key]) grouped[key] = { total: 0, completed: 0 };
          grouped[key].total += 1;
          if (log.completed) grouped[key].completed += 1;
        });
        const monthList = Object.entries(grouped)
          .map(([key, counts]) => ({ key, ...counts }))
          .sort((a, b) => (a.key < b.key ? 1 : -1)); // newest month first
        setMonths(monthList);
      }
      setLoading(false);
    }
    load();
  }, [router]);

  const openTotal = months.reduce((n, m) => n + (m.total - m.completed), 0);

  return (
    <Shell title="Lorry outbound" subtitle="Pick a month to see its logs" actions={<ButtonLink href="/new-log">New log</ButtonLink>}>
      {loading && <SkeletonList rows={3} />}

      {!loading && openTotal > 0 && (
        <Highlight tone="amber">{openTotal} log{openTotal === 1 ? '' : 's'} still open</Highlight>
      )}

      {!loading && months.length === 0 && (
        <p className="text-muted">No logs yet. Tap “New log” to create your first one.</p>
      )}

      <div className="space-y-3 md:space-y-4">
        {months.map((m) => {
          const label = new Date(`${m.key}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
          const allDone = m.completed === m.total;
          return (
            <Link
              key={m.key}
              href={`/dashboard/${m.key}`}
              className="bg-white rounded-2xl p-4 border border-line flex items-center gap-3 min-h-[60px] hover:border-pine/40 transition"
            >
              <div className="flex-1 min-w-0">
                <p className="text-[17px] font-bold text-ink">{label}</p>
                <p className="text-[13px] text-muted mt-0.5">{m.total} dispatch log{m.total === 1 ? '' : 's'}</p>
              </div>
              <Badge tone={allDone ? 'pine' : 'amber'}>{allDone ? 'Completed' : `${m.completed}/${m.total}`}</Badge>
              <Chevron className="w-4 h-4 text-muted" />
            </Link>
          );
        })}
      </div>
    </Shell>
  );
}
