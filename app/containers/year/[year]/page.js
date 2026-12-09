'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { hasPower } from '@/lib/access';
import { LIST_COLS, attention, daysBetween, fmtDate, missingInfo, shipmentYear, todayISO } from '@/lib/containers';
import MiniProgress from '@/components/MiniProgress';
import Shell from '@/components/Shell';
import { Chevron } from '@/components/Icons';
import { Badge, ButtonLink, Highlight, SkeletonList } from '@/components/ui';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'progress', label: 'In progress' },
  { key: 'attention', label: 'Needs attention' },
  { key: 'done', label: 'Done' },
];

export default function YearPage() {
  const { year } = useParams();
  const [rows, setRows] = useState(null);
  const [allowed, setAllowed] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState('all');
  const [permitExp, setPermitExp] = useState({});   // shipment id -> sorted permit expiry dates

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      const ok = hasPower(user, 'wheels_containers');
      setAllowed(ok);
      if (!ok) return;
      const { data, error } = await supabase.from('container_shipments').select(LIST_COLS);
      if (error) { setLoadError(error.message); return; }
      const { data: pm } = await supabase.from('container_permits').select('shipment_id, expiry_date').not('expiry_date', 'is', null);
      const map = {};
      (pm || []).forEach((p) => { (map[p.shipment_id] ||= []).push(p.expiry_date); });
      Object.values(map).forEach((a) => a.sort());
      setPermitExp(map);
      setRows((data || []).filter((r) => String(shipmentYear(r)) === String(year))
        .sort((a, b) => String(b.invoice_date || b.created_at).localeCompare(String(a.invoice_date || a.created_at))));
    })();
  }, [year]);

  if (allowed === false) {
    return <Shell title={year} back="/containers" backLabel="Container inbound"><Highlight tone="sky" icon="lock">You don’t have permission to open Container inbound. Ask Liau.</Highlight></Shell>;
  }

  const today = todayISO();
  const withInfo = (rows || []).map((r) => ({ ...r, _why: attention(r, today), _missing: missingInfo(r) }));
  const counts = {
    all: withInfo.length,
    progress: withInfo.filter((r) => !r.completed).length,
    attention: withInfo.filter((r) => r._why.length).length,
    done: withInfo.filter((r) => r.completed).length,
  };
  const shown = withInfo.filter((r) => (
    filter === 'all' ? true : filter === 'progress' ? !r.completed : filter === 'done' ? r.completed : r._why.length > 0
  ));

  return (
    <Shell title={`Containers ${year}`} subtitle="Year of the invoice date" back="/containers" backLabel="Container inbound" actions={<ButtonLink href="/containers/new">Add shipment</ButtonLink>}>
      {loadError && <Highlight tone="rose">Could not load the shipments. {loadError}</Highlight>}
      {!rows && !loadError && <SkeletonList rows={4} />}

      {rows && (
        <>
          <div className="flex gap-2 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
            {FILTERS.map((f) => (
              <button key={f.key} onClick={() => setFilter(f.key)}
                className={`min-h-[44px] px-4 rounded-full text-sm font-semibold whitespace-nowrap ${filter === f.key ? 'bg-pine text-white' : 'bg-white border border-line text-ink'}`}>
                {f.label} {counts[f.key]}
              </button>
            ))}
          </div>

          {shown.length === 0 && <p className="text-muted normal-case">Nothing here.</p>}

          <div className="space-y-3">
            {shown.map((r) => {
              const toEta = r.eta ? daysBetween(today, r.eta) : null;
              const badge = r.completed ? <Badge tone="pine">Complete</Badge>
                : r._why[0] ? <Badge tone={r._why[0].tone}>{r._why[0].badge}</Badge>
                : r._missing.length ? <Badge tone="amber">Info not complete</Badge> : null;
              return (
                <Link key={r.id} href={`/containers/${r.id}`} className="block bg-white border border-line rounded-2xl p-4 hover:border-pine/40 transition">
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] text-muted truncate">
                        {r.supplier_name || 'Supplier not set'}
                        {r.invoice_number && <span className="font-semibold text-ink"> · INV {r.invoice_number}</span>}
                      </div>
                      <div className="grid grid-cols-2 gap-3 mt-1">
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-muted">INVOICE DATE</div>
                          <div className="text-[17px] font-bold truncate">{r.invoice_date ? fmtDate(r.invoice_date) : 'Not set'}</div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-muted">ETA</div>
                          <div className="text-[17px] font-bold truncate">{r.eta ? fmtDate(r.eta) : 'Not set'}</div>
                          {toEta !== null && !r.s9_done && !r.completed && <div className="text-xs text-muted">{toEta >= 0 ? `in ${toEta} day${toEta === 1 ? '' : 's'}` : `passed ${-toEta} day${toEta === -1 ? '' : 's'} ago`}</div>}
                        </div>
                      </div>
                    </div>
                    <Chevron className="w-4 h-4 text-muted" />
                  </div>
                  {!r.completed && permitExp[r.id]?.length > 0 && (
                    <div className="text-xs text-muted mt-2">Permit expires {permitExp[r.id].map((d) => fmtDate(d)).join(' · ')}</div>
                  )}
                  <div className="flex items-end justify-between gap-3 mt-3">
                    <div className="min-w-0 overflow-hidden"><MiniProgress row={r} /></div>
                    {badge}
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </Shell>
  );
}
