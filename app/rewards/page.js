'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import Shell from '@/components/Shell';
import { Icon, Chevron } from '@/components/Icons';
import { Badge, Card, Skeleton } from '@/components/ui';

// Reports home: completion for the month, the three reports with their headline number,
// and the latest few logs. (Rewards themselves live in LHG Journey.)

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

export default function ReportsPage() {
  const [yearMonth, setYearMonth] = useState(currentYearMonth());
  const [logs, setLogs] = useState([]);
  const [logisticsErrs, setLogisticsErrs] = useState(0);
  const [operationErrs, setOperationErrs] = useState(0);
  const [undelivered, setUndelivered] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { start, end } = monthRange(yearMonth);
      const inMonth = (d) => d && d.log_date >= start && d.log_date <= end;

      const { data } = await supabase
        .from('dispatch_logs')
        .select('id, driver_name, log_date, completed')
        .gte('log_date', start)
        .lte('log_date', end)
        .order('log_date', { ascending: false });
      setLogs(data || []);

      // Same counting as the three report pages (DO-0 is exempt everywhere).
      const { data: errs } = await supabase
        .from('status_errors')
        .select('department, dispatch_logs ( log_date )')
        .neq('invoice_number', 'DO-0');
      const month = (errs || []).filter((e) => inMonth(e.dispatch_logs));
      setLogisticsErrs(month.filter((e) => e.department === 'Logistics').length);
      setOperationErrs(month.filter((e) => e.department === 'Operation').length);

      const { data: und } = await supabase
        .from('undelivered_items')
        .select('dispatch_logs ( log_date )')
        .neq('invoice_number', 'DO-0');
      setUndelivered((und || []).filter((u) => inMonth(u.dispatch_logs)).length);

      setLoading(false);
    })();
  }, [yearMonth]);

  const total = logs.length;
  const done = logs.filter((l) => l.completed).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const accuracy = (errs) => (total ? `${Math.max(0, Math.round((1 - errs / total) * 100))}%` : '—');

  const REPORTS = [
    { href: '/rewards/delivery-accuracy', name: 'Delivery accuracy', icon: 'truck', stat: accuracy(logisticsErrs), tone: 'text-pine', note: 'Logistics errors by team' },
    { href: '/rewards/outbound-accuracy', name: 'Outbound accuracy', icon: 'box', stat: accuracy(operationErrs), tone: 'text-pine', note: 'Operation errors by loader' },
    { href: '/rewards/orange-deliveries', name: 'Orange deliveries', icon: 'warning', stat: `${undelivered} DO${undelivered === 1 ? '' : 'S'}`, tone: 'text-amber', note: 'Undelivered DOs by team' },
  ];

  const monthPicker = (
    <label className="relative bg-white border border-line rounded-xl min-h-[44px] px-3 flex items-center gap-2 shrink-0 cursor-pointer">
      <Icon name="calendar" className="w-5 h-5" />
      <span className="text-sm font-semibold whitespace-nowrap">
        {new Date(`${yearMonth}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
      </span>
      <input type="month" value={yearMonth} onChange={(e) => e.target.value && setYearMonth(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" aria-label="Month" />
    </label>
  );

  return (
    <Shell title="Reports" subtitle="Monthly reference reports" actions={monthPicker}>
      {/* The one standout card: navy */}
      <div className="bg-navy text-white rounded-2xl p-4 flex items-center justify-between gap-4">
        <div className="shrink-0">
          <p className="text-sm text-white/70">Logs this month</p>
          <p className="text-[28px] font-bold leading-tight mt-0.5">{loading ? '…' : `${done} of ${total} logs`}</p>
          <p className="text-sm text-white/70">Completed</p>
        </div>
        <div className="flex-1 max-w-sm">
          <div className="h-2 rounded-full bg-white/20 overflow-hidden">
            <div className="h-full rounded-full bg-pine-patch" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-white/70 text-right mt-1.5">{pct}%</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {REPORTS.map((r) => (
          <Link key={r.href} href={r.href} className="bg-white rounded-2xl p-4 border border-line hover:border-pine/40 transition">
            <div className="flex items-center gap-3">
              <Icon name={r.icon} className="w-6 h-6" />
              <p className="flex-1 text-sm font-bold text-ink">{r.name}</p>
              <Chevron className="w-4 h-4 text-muted" />
            </div>
            <p className={`text-[28px] font-bold mt-2 ${r.tone}`}>{loading ? '…' : r.stat}</p>
            <p className="text-xs text-muted mt-0.5">{r.note}</p>
          </Link>
        ))}
      </div>

      {/* Only the latest few logs, so this page stays short. */}
      <Card className="!py-1">
        {loading ? (
          <Skeleton className="h-24 my-3" />
        ) : logs.length === 0 ? (
          <p className="text-sm text-muted py-4">No logs this month.</p>
        ) : (
          logs.slice(0, 4).map((l) => (
            <Link key={l.id} href={`/log/${l.id}`} className="flex items-center gap-3 min-h-[56px] border-b border-line last:border-0">
              <span className="flex-1 min-w-0 text-sm text-ink">
                <span className="font-semibold">{shortDate(l.log_date)}</span>
                <span className="text-muted"> · {l.driver_name}</span>
              </span>
              <Badge tone={l.completed ? 'pine' : 'amber'}>{l.completed ? 'Completed' : 'In progress'}</Badge>
            </Link>
          ))
        )}
      </Card>
    </Shell>
  );
}
