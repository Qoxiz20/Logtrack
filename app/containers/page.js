'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { hasPower } from '@/lib/access';
import { LIST_COLS, attention, shipmentYear, todayISO } from '@/lib/containers';
import Shell from '@/components/Shell';
import { Chevron } from '@/components/Icons';
import { Badge, ButtonLink, Highlight, SkeletonList } from '@/components/ui';

// Container inbound: one folder per INVOICE year (like the month folders in Lorry outbound).
export default function ContainersPage() {
  const [rows, setRows] = useState(null);
  const [allowed, setAllowed] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      const ok = hasPower(user, 'wheels_containers');
      setAllowed(ok);
      if (!ok) return;
      const { data, error } = await supabase.from('container_shipments').select(LIST_COLS);
      if (error) { setLoadError(error.message); return; }
      setRows(data || []);
    })();
  }, []);

  if (allowed === false) {
    return (
      <Shell title="Container inbound">
        <Highlight tone="sky" icon="lock">You don’t have permission to open Container inbound. Ask Liau to switch it on for you in LHG Journey.</Highlight>
      </Shell>
    );
  }

  const today = todayISO();
  const years = {};
  (rows || []).forEach((r) => {
    const y = shipmentYear(r);
    const g = (years[y] ||= { year: y, total: 0, open: 0, attention: 0 });
    g.total += 1;
    if (!r.completed) g.open += 1;
    if (attention(r, today).length) g.attention += 1;
  });
  const list = Object.values(years).sort((a, b) => b.year - a.year);

  return (
    <Shell title="Container inbound" subtitle="Pick a year (by invoice date) to see its shipments" actions={<ButtonLink href="/containers/new">Add shipment</ButtonLink>}>
      {loadError && <Highlight tone="rose">Could not load the shipments. {loadError}</Highlight>}
      {!rows && !loadError && <SkeletonList rows={3} />}
      {rows && list.length === 0 && <p className="text-muted normal-case">No shipments yet. Tap “Add shipment” to add the first one.</p>}
      <div className="space-y-3 md:space-y-4">
        {list.map((g) => (
          <Link key={g.year} href={`/containers/year/${g.year}`} className="bg-white rounded-2xl p-4 border border-line flex items-center gap-3 min-h-[60px] hover:border-pine/40 transition">
            <div className="flex-1 min-w-0">
              <p className="text-[17px] font-bold text-ink">{g.year}</p>
              <p className="text-[13px] text-muted mt-0.5">{g.total} container{g.total === 1 ? '' : 's'} · {g.open} in progress</p>
            </div>
            {g.attention > 0 ? <Badge tone="rose">{g.attention} need attention</Badge> : <Badge tone={g.open ? 'amber' : 'pine'}>{g.open ? `${g.open} open` : 'All complete'}</Badge>}
            <Chevron className="w-4 h-4 text-muted" />
          </Link>
        ))}
      </div>
    </Shell>
  );
}
