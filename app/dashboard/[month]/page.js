'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import Shell from '@/components/Shell';
import { Badge, SkeletonList } from '@/components/ui';

function monthRange(yearMonth) {
  const [year, month] = yearMonth.split('-').map(Number);
  const start = `${yearMonth}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const end = `${yearMonth}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}

export default function MonthPage() {
  const router = useRouter();
  const { month } = useParams(); // "YYYY-MM"
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  async function load() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.replace('/login');
      return;
    }
    const { start, end } = monthRange(month);
    const { data, error } = await supabase
      .from('dispatch_logs')
      .select(`
        id, driver_name, log_date, to_delivery_total, completed,
        from_delivery_items ( type, cash_amount, cheque_number, customer, collected ),
        status_errors ( invoice_number, error_type, department, resolved ),
        undelivered_items ( invoice_number, customer, amount, resolved )
      `)
      .gte('log_date', start)
      .lte('log_date', end)
      .order('log_date', { ascending: false });

    if (!error) setLogs(data || []);
    setLoading(false);
  }

  const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <Shell title={monthLabel} back="/dashboard" backLabel="All months">
      {loading && <SkeletonList rows={3} />}
      {!loading && logs.length === 0 && <p className="text-muted">No dispatch logs in this month.</p>}

      <div className="space-y-3">
        {logs.map((log) => {
          const moneyEntries = (log.from_delivery_items || []).filter((f) => f.type === 'cash' || f.type === 'cheque');
          const errors = log.status_errors || [];
          const undeliveredEntries = log.undelivered_items || [];
          const dateLabel = new Date(log.log_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

          return (
            <Link
              key={log.id}
              href={`/log/${log.id}`}
              className="block bg-white rounded-2xl p-4 border border-line hover:border-pine/40 transition"
            >
              {/* Date is the biggest element, driver name secondary */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xl font-bold text-ink leading-tight">{dateLabel}</p>
                  <p className="text-sm text-muted">{log.driver_name}</p>
                </div>
                <Badge tone={log.completed ? 'pine' : 'amber'}>{log.completed ? 'Complete' : 'In progress'}</Badge>
              </div>

              <p className="text-sm text-ink mt-2">To delivery: <strong>RM {Number(log.to_delivery_total).toLocaleString()}</strong></p>

              {moneyEntries.length > 0 && (
                <div className="mt-1 space-y-0.5">
                  {moneyEntries.map((c, i) => (
                    <p key={i} className="text-xs text-muted">
                      {c.type === 'cash' ? 'Cash' : 'Cheque'} {c.cash_amount} from {c.customer} — {c.collected ? 'Collected' : 'Pending'}
                    </p>
                  ))}
                </div>
              )}

              {undeliveredEntries.length > 0 && (
                <div className="mt-1 space-y-0.5">
                  {undeliveredEntries.map((u, i) => (
                    <p key={i} className="text-xs text-muted">
                      Undelivered: {u.invoice_number} — {u.customer} — RM {Number(u.amount).toLocaleString()} — {u.resolved ? 'Resolved' : (u.invoice_number === 'DO-0' ? 'Not tracked' : 'Pending')}
                    </p>
                  ))}
                </div>
              )}

              {errors.length === 0 ? (
                <p className="text-xs mt-1.5 text-pine font-semibold">Status: all good</p>
              ) : (
                <div className="mt-1.5 space-y-0.5">
                  {errors.map((e, i) => (
                    <p key={i} className="text-xs text-muted">
                      {e.invoice_number} — {e.error_type} ({e.department}) — {e.resolved ? 'Resolved' : 'Active'}
                    </p>
                  ))}
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </Shell>
  );
}
