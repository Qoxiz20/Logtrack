'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import Shell from '@/components/Shell';
import { useToast } from '@/components/Toast';
import { Button, Card, Skeleton, inputCls } from '@/components/ui';

function currentYearMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
function monthRange(yearMonth) {
  const [year, month] = yearMonth.split('-').map(Number);
  const start = `${yearMonth}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const end = `${yearMonth}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}
function formatMonthDay(dateStr) {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function OutboundAccuracyPage() {
  const router = useRouter();
  const toast = useToast();
  const [yearMonth, setYearMonth] = useState(currentYearMonth());
  const [reportText, setReportText] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearMonth]);

  async function load() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.replace('/login');
      return;
    }
    setLoading(true);
    setCopied(false);

    const { start, end } = monthRange(yearMonth);

    // All trips this month, per LOADER — used as the denominator for the accuracy %.
    // Loader is free-typed text (not a fixed list), so this groups by exact match —
    // a typo like "kenneth" vs "Kenneth" will currently count as two different loaders.
    const { data: logs } = await supabase
      .from('dispatch_logs')
      .select('id, loader_name, log_date')
      .gte('log_date', start)
      .lte('log_date', end);

    // Operation-department errors, joined back to loader + date, filtered to this month client-side.
    const { data: allErrs } = await supabase
      .from('status_errors')
      .select('invoice_number, error_type, dispatch_log_id, dispatch_logs ( loader_name, log_date )')
      .eq('department', 'Operation')
      .neq('invoice_number', 'DO-0');
    const errs = (allErrs || []).filter(
      (e) => e.dispatch_logs && e.dispatch_logs.log_date >= start && e.dispatch_logs.log_date <= end
    );

    const monthLabel = new Date(`${yearMonth}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

    const tripsByLoader = {};
    (logs || []).forEach((l) => {
      const loader = l.loader_name?.trim() || 'Unassigned';
      tripsByLoader[loader] = (tripsByLoader[loader] || 0) + 1;
    });

    const byLoader = {};
    errs.forEach((e) => {
      const loader = e.dispatch_logs.loader_name?.trim() || 'Unassigned';
      const date = e.dispatch_logs.log_date;
      if (!byLoader[loader]) byLoader[loader] = {};
      if (!byLoader[loader][date]) byLoader[loader][date] = [];
      byLoader[loader][date].push({ invoice: e.invoice_number, type: e.error_type });
    });

    let text = `OUTBOUND ACCURACY — ${monthLabel.toUpperCase()}\n${'='.repeat(40)}\n\n`;

    const loaders = Object.keys(tripsByLoader).sort();
    if (loaders.length === 0) {
      text += 'No dispatch logs found for this month.\n';
    }

    loaders.forEach((loader) => {
      const days = byLoader[loader] ? Object.keys(byLoader[loader]).sort() : [];
      let totalErrors = 0;

      text += `LOADER: ${loader.toUpperCase()}\n`;
      if (days.length === 0) {
        text += `No operation errors this month.\n`;
      } else {
        days.forEach((date) => {
          const problems = byLoader[loader][date];
          totalErrors += problems.length;
          text += `${formatMonthDay(date)} Loader: ${loader} - ${problems.length} problem${problems.length > 1 ? 's' : ''}\n`;
          problems.forEach((p, idx) => {
            text += `Problem ${idx + 1}: ${p.invoice}, ${p.type}\n`;
          });
        });
      }

      const trips = tripsByLoader[loader] || 0;
      const pct = trips > 0 ? ((totalErrors / trips) * 100).toFixed(1) : '0.0';
      text += `Monthly summary: Loader ${loader} total ${totalErrors} operation errors in ${monthLabel} (${totalErrors} error bills / ${trips} outbound = ${pct}%)\n`;
      text += `${'-'.repeat(40)}\n\n`;
    });

    setReportText(text);
    setLoading(false);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy automatically — please select the text and copy manually.');
    }
  }

  return (
    <Shell title="Outbound accuracy" back="/rewards" backLabel="Reports">
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-muted">Operation-department errors, by loader, with a monthly accuracy summary.</p>
        <input type="month" value={yearMonth} onChange={(e) => setYearMonth(e.target.value)} className={`${inputCls} sm:w-auto`} />
      </Card>

      {loading ? (
        <Skeleton className="h-64" />
      ) : (
        <Card>
          <div className="flex justify-end mb-2">
            <Button variant={copied ? 'secondary' : 'primary'} onClick={handleCopy} className="!min-h-[44px]">
              {copied ? 'Copied!' : 'Copy to clipboard'}
            </Button>
          </div>
          <textarea
            readOnly
            value={reportText}
            rows={20}
            className="w-full text-xs font-mono p-3 rounded-xl border border-line bg-canvas text-ink"
          />
        </Card>
      )}
    </Shell>
  );
}
