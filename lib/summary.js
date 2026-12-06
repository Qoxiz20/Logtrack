import { supabase } from '@/lib/supabaseClient';

// The dispatch numbers for one month, used by the Home page and the Reports page.
// Same counting as the three copy-paste reports (DO-0 is exempt everywhere).
export function currentYearMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
export function monthRange(yearMonth) {
  const [year, month] = yearMonth.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return { start: `${yearMonth}-01`, end: `${yearMonth}-${String(lastDay).padStart(2, '0')}` };
}

export async function loadMonthSummary(yearMonth) {
  const { start, end } = monthRange(yearMonth);
  const inMonth = (d) => d && d.log_date >= start && d.log_date <= end;

  const { data: logs } = await supabase
    .from('dispatch_logs')
    .select('id, driver_name, log_date, completed')
    .gte('log_date', start)
    .lte('log_date', end)
    .order('log_date', { ascending: false });

  const { data: errs } = await supabase
    .from('status_errors')
    .select('department, dispatch_logs ( log_date )')
    .neq('invoice_number', 'DO-0');
  const month = (errs || []).filter((e) => inMonth(e.dispatch_logs));

  const { data: und } = await supabase
    .from('undelivered_items')
    .select('dispatch_logs ( log_date )')
    .neq('invoice_number', 'DO-0');

  const list = logs || [];
  const total = list.length;
  const done = list.filter((l) => l.completed).length;
  const logisticsErrs = month.filter((e) => e.department === 'Logistics').length;
  const operationErrs = month.filter((e) => e.department === 'Operation').length;
  const accuracy = (n) => (total ? Math.max(0, Math.round((1 - n / total) * 100)) : null);
  return {
    logs: list,
    total,
    done,
    pct: total ? Math.round((done / total) * 100) : 0,
    deliveryAccuracy: accuracy(logisticsErrs),
    outboundAccuracy: accuracy(operationErrs),
    undelivered: (und || []).filter((u) => inMonth(u.dispatch_logs)).length,
  };
}
