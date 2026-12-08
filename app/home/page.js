'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { hasPower } from '@/lib/access';
import { currentYearMonth, loadMonthSummary } from '@/lib/summary';
import { LIST_COLS, attention, summarize } from '@/lib/containers';
import Shell from '@/components/Shell';
import { Icon, Chevron } from '@/components/Icons';
import { Badge, Highlight, Skeleton } from '@/components/ui';

// Home = a summary of both sides of the business: dispatch logs and container shipments.
// Everyone with Wheels access sees this page. The container card is only clickable for people
// who have the "wheels_containers" power (others still see the numbers).

function Stat({ label, value, tone = 'text-ink', note, href }) {
  const inner = (
    <>
      <div className="flex items-center justify-between text-xs font-semibold text-muted">
        <span>{label}</span>{href && <Chevron className="w-3.5 h-3.5" />}
      </div>
      <div className={`text-[26px] font-bold leading-tight mt-1 ${tone}`}>{value}</div>
      {note && <div className="text-[11px] text-muted mt-0.5">{note}</div>}
    </>
  );
  const cls = 'block min-w-0 border border-line rounded-xl p-3 bg-white';
  return href ? <Link href={href} className={`${cls} hover:border-pine/40`}>{inner}</Link> : <div className={cls}>{inner}</div>;
}

export default function HomePage() {
  const yearMonth = currentYearMonth();
  const [sum, setSum] = useState(null);
  const [canContainers, setCanContainers] = useState(false);
  const [box, setBox] = useState(null); // { open, arriving, needs, rows }
  const monthName = new Date(`${yearMonth}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long' });

  useEffect(() => {
    (async () => {
      setSum(await loadMonthSummary(yearMonth));
      const { data: { user } } = await supabase.auth.getUser();
      const allowed = hasPower(user, 'wheels_containers');
      setCanContainers(allowed);
      if (allowed) {
        const { data } = await supabase.from('container_shipments').select(LIST_COLS);
        const s = summarize(data || []);
        setBox({ open: s.open, arriving: s.arriving, needs: s.needs, rows: s.needsRows });
      } else {
        const { data } = await supabase.rpc('wheels_container_summary');
        setBox(data ? { open: data.open, arriving: data.arriving, needs: data.needs, rows: [] } : { open: 0, arriving: 0, needs: 0, rows: [] });
      }
    })();
  }, [yearMonth]);

  const openLogs = sum ? sum.total - sum.done : 0;
  const pct = (v) => (v === null || v === undefined ? '—' : `${v}%`);

  return (
    <Shell title="Home" subtitle="This month at a glance">
      {/* ---------- Dispatch ---------- */}
      <div className="bg-white border border-line rounded-2xl p-4">
        <Link href="/dashboard" className="flex items-center gap-2.5 min-h-[44px]">
          <Icon name="truck" className="w-[26px] h-[26px]" />
          <span className="flex-1 text-[17px] font-bold">Lorry outbound</span>
          <span className="text-[13px] font-semibold text-pine">Open lorry</span>
          <Chevron className="w-4 h-4 text-muted" />
        </Link>
        {!sum ? <Skeleton className="h-40 mt-2" /> : (
          <div className="mt-2 flex flex-col md:flex-row gap-3">
            <div className="bg-navy text-white rounded-xl p-4 md:w-[210px] shrink-0">
              <div className="text-[13px] text-white/70">{monthName}</div>
              <div className="text-[28px] font-bold leading-tight mt-0.5">{sum.done} of {sum.total} logs</div>
              <div className="text-[13px] text-white/70">Completed</div>
              <div className="h-2 rounded-full bg-white/20 mt-3 overflow-hidden"><div className="h-full rounded-full bg-pine-patch" style={{ width: `${sum.pct}%` }} /></div>
              <div className="text-xs text-white/70 text-right mt-1">{sum.pct}%</div>
            </div>
            <div className="flex-1 min-w-0 space-y-3">
              <div className="grid grid-cols-3 gap-2 md:gap-3">
                <Stat label="Delivery accuracy" value={pct(sum.deliveryAccuracy)} tone="text-pine" note="Logistics errors by team" href="/rewards/delivery-accuracy" />
                <Stat label="Outbound accuracy" value={pct(sum.outboundAccuracy)} tone="text-pine" note="Operation errors by loader" href="/rewards/outbound-accuracy" />
                <Stat label="Orange deliveries" value={`${sum.undelivered} DO${sum.undelivered === 1 ? '' : 'S'}`} tone="text-amber" note="Undelivered DOs by team" href="/rewards/orange-deliveries" />
              </div>
              {openLogs > 0 && <Highlight tone="amber">{openLogs} log{openLogs === 1 ? '' : 's'} in {monthName} {openLogs === 1 ? 'is' : 'are'} still open</Highlight>}
            </div>
          </div>
        )}
      </div>

      {/* ---------- Containers ---------- */}
      <div className={`bg-white border border-line rounded-2xl p-4 ${canContainers ? '' : 'opacity-70'}`}>
        {canContainers ? (
          <Link href="/containers" className="flex items-center gap-2.5 min-h-[44px]">
            <Icon name="box" className="w-[26px] h-[26px]" />
            <span className="flex-1 text-[17px] font-bold">Container inbound</span>
            <span className="text-[13px] font-semibold text-pine">Open containers</span>
            <Chevron className="w-4 h-4 text-muted" />
          </Link>
        ) : (
          <div className="flex items-center gap-2.5 min-h-[44px]">
            <Icon name="box" className="w-[26px] h-[26px]" />
            <span className="flex-1 text-[17px] font-bold">Container inbound</span>
            <Icon name="lock" className="w-5 h-5" />
          </div>
        )}
        {!box ? <Skeleton className="h-28 mt-2" /> : (
          <>
            <div className="grid grid-cols-3 gap-2 md:gap-3 mt-2">
              <Stat label="In progress" value={box.open} note="Shipments" />
              <Stat label="Arriving soon" value={box.arriving} tone="text-amber" note="Within 14 days" />
              <Stat label="Needs attention" value={box.needs} tone={box.needs ? 'text-rose' : 'text-ink'} note="Action needed" />
            </div>
            {!canContainers && <p className="text-xs text-muted mt-3 normal-case">You can see the numbers, but opening the Container Tracker needs permission. Ask Liau.</p>}
            {canContainers && box.rows.length > 0 && (
              <div className="mt-4">
                <div className="text-[13px] font-semibold text-muted">Needs attention</div>
                {box.rows.slice(0, 5).map((r) => {
                  const why = attention(r)[0];
                  return (
                    <Link key={r.id} href={`/containers/${r.id}`} className="flex items-center gap-3 min-h-[56px] border-b border-line last:border-0">
                      <div className="flex-1 min-w-0">
                        <div className="text-[15px] font-semibold truncate">{r.supplier_name || 'Supplier not set'}{r.invoice_number ? ` · INV ${r.invoice_number}` : ''}</div>
                        <div className="text-xs text-muted normal-case">{why.text}</div>
                      </div>
                      <Badge tone={why.tone}>{why.badge}</Badge>
                      <Chevron className="w-4 h-4 text-muted" />
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </Shell>
  );
}
