'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import Shell from '@/components/Shell';
import { Chevron } from '@/components/Icons';
import { Badge, Card, SkeletonList, inputCls } from '@/components/ui';

// Reports home: how many logs were completed this month, plus the three copy-paste reports.

function currentYearMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function monthRange(yearMonth) {
  const [year, month] = yearMonth.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return { start: `${yearMonth}-01`, end: `${yearMonth}-${String(lastDay).padStart(2, '0')}` };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]}`; };

const REPORTS = [
  { href: '/rewards/delivery-accuracy', name: 'Delivery accuracy', note: 'Logistics errors by team' },
  { href: '/rewards/outbound-accuracy', name: 'Outbound accuracy', note: 'Operation errors by loader' },
  { href: '/rewards/orange-deliveries', name: 'Orange deliveries', note: 'Undelivered DOs by team' },
];

export default function ReportsPage() {
  const [yearMonth, setYearMonth] = useState(currentYearMonth());
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { start, end } = monthRange(yearMonth);
      const { data } = await supabase
        .from('dispatch_logs')
        .select('id, driver_name, log_date, completed')
        .gte('log_date', start)
        .lte('log_date', end)
        .order('log_date');
      setLogs(data || []);
      setLoading(false);
    })();
  }, [yearMonth]);

  const monthLabel = new Date(`${yearMonth}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const done = logs.filter((l) => l.completed).length;

  return (
    <Shell title="Reports" subtitle="Monthly completion and copy-paste reports">
      {/* The one standout card: navy */}
      <div className="bg-navy text-white rounded-2xl p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-white/70">{monthLabel}</p>
          <p className="text-2xl font-bold mt-0.5">{done} of {logs.length} log{logs.length === 1 ? '' : 's'} completed</p>
        </div>
        <input type="month" value={yearMonth} onChange={(e) => setYearMonth(e.target.value)}
          className={`${inputCls} !w-auto !bg-white`} aria-label="Month" />
      </div>

      <Card className="!p-0">
        {loading ? (
          <div className="p-4"><SkeletonList rows={3} /></div>
        ) : logs.length === 0 ? (
          <p className="text-sm text-muted p-4">No logs this month.</p>
        ) : (
          logs.map((l) => (
            <Link key={l.id} href={`/log/${l.id}`} className="flex items-center gap-3 px-4 min-h-[56px] border-b border-line last:border-0">
              <span className="flex-1 min-w-0 text-sm text-ink">
                <span className="font-semibold">{shortDate(l.log_date)}</span>
                <span className="text-muted"> · {l.driver_name}</span>
              </span>
              <Badge tone={l.completed ? 'pine' : 'amber'}>{l.completed ? 'Completed' : 'In progress'}</Badge>
              <Chevron className="w-4 h-4 text-muted" />
            </Link>
          ))
        )}
      </Card>

      <section>
        <h2 className="text-sm font-semibold text-ink mb-2">Copy-paste reports</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {REPORTS.map((r) => (
            <Link key={r.href} href={r.href} className="bg-white rounded-2xl p-4 border border-line hover:border-pine/40 transition min-h-[60px]">
              <p className="text-sm font-semibold text-ink">{r.name}</p>
              <p className="text-xs text-muted mt-1">{r.note}</p>
            </Link>
          ))}
        </div>
      </section>
    </Shell>
  );
}
