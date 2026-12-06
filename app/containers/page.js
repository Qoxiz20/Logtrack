'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { hasPower } from '@/lib/access';
import { LIST_COLS, STEPS, attention, currentStep, doneCount, fmtDate, missingInfo, daysBetween, todayISO } from '@/lib/containers';
import Shell from '@/components/Shell';
import { Chevron } from '@/components/Icons';
import { Badge, ButtonLink, Highlight, SkeletonList } from '@/components/ui';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'progress', label: 'In progress' },
  { key: 'attention', label: 'Needs attention' },
  { key: 'done', label: 'Done' },
];

export default function ContainersPage() {
  const [rows, setRows] = useState(null);
  const [allowed, setAllowed] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      const ok = hasPower(user, 'wheels_containers');
      setAllowed(ok);
      if (!ok) return;
      const { data, error } = await supabase.from('container_shipments').select(LIST_COLS).order('created_at', { ascending: false });
      if (error) { setLoadError(error.message); return; }
      setRows(data || []);
    })();
  }, []);

  if (allowed === false) {
    return (
      <Shell title="Container tracker">
        <Highlight tone="sky" icon="lock">You don’t have permission to open the Container Tracker. Ask Liau to switch it on for you in LHG Journey.</Highlight>
      </Shell>
    );
  }

  const today = todayISO();
  const withInfo = (rows || []).map((r) => ({ ...r, _why: attention(r, today), _missing: missingInfo(r) }));
  const counts = {
    all: withInfo.length,
    progress: withInfo.filter((r) => !r.s11_done).length,
    attention: withInfo.filter((r) => r._why.length).length,
    done: withInfo.filter((r) => r.s11_done).length,
  };
  const shown = withInfo.filter((r) => (
    filter === 'all' ? true : filter === 'progress' ? !r.s11_done : filter === 'done' ? r.s11_done : r._why.length > 0
  ));

  return (
    <Shell title="Container tracker" subtitle="Import shipments, from deposit to paying the Freight Forwarder" actions={<ButtonLink href="/containers/new">Add shipment</ButtonLink>}>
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

          {shown.length === 0 && <p className="text-muted normal-case">{rows.length === 0 ? 'No shipments yet. Tap “Add shipment” to add the first one.' : 'Nothing here.'}</p>}

          <div className="space-y-3">
            {shown.map((r) => {
              const cur = currentStep(r);
              const sub = [r.invoice_number && `INV ${r.invoice_number}`, r.bl_number && `BL ${r.bl_number}`].filter(Boolean).join(' · ') || 'No details yet';
              const toEta = r.eta ? daysBetween(today, r.eta) : null;
              const badge = r._why[0]
                ? <Badge tone={r._why[0].tone}>{r._why[0].badge}</Badge>
                : r._missing.length ? <Badge tone="amber">Info not complete</Badge> : r.s11_done ? <Badge tone="pine">Done</Badge> : null;
              return (
                <Link key={r.id} href={`/containers/${r.id}`} className="block bg-white border border-line rounded-2xl p-4 hover:border-pine/40 transition">
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="text-[17px] font-bold truncate">{r.supplier_name || 'Supplier not set'}</div>
                      <div className="text-[13px] text-muted truncate">{sub}</div>
                    </div>
                    <div className="hidden sm:block text-right shrink-0">
                      <div className="text-sm font-semibold">{r.eta ? `ETA ${fmtDate(r.eta)}` : 'No ETA yet'}</div>
                      <div className="text-xs text-muted">{toEta !== null && !r.s9_done ? (toEta >= 0 ? `in ${toEta} day${toEta === 1 ? '' : 's'}` : `passed ${-toEta} day${toEta === -1 ? '' : 's'} ago`) : ''}</div>
                    </div>
                    <Chevron className="w-4 h-4 text-muted" />
                  </div>
                  <div className="flex items-center justify-between gap-3 mt-3">
                    <div className="text-xs text-muted min-w-0">
                      {cur ? `Step ${cur.n} of ${STEPS.length} · ${cur.label}` : 'All 11 steps done'} · {doneCount(r)} done
                    </div>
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
