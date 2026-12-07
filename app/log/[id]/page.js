'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { ERROR_TYPES, DEPARTMENTS, computeRewardEarned } from '@/lib/reward';
import Shell from '@/components/Shell';
import { Icon } from '@/components/Icons';
import { useToast } from '@/components/Toast';
import { friendly } from '@/lib/errors';
import { Button, ConfirmDialog, Highlight, SkeletonList } from '@/components/ui';
import { isAdminUser, hasPower } from '@/lib/access';
import CrewSelect from '@/components/CrewSelect';

export default function LogDetailPage() {
  const router = useRouter();
  const toast = useToast();
  const [dialog, setDialog] = useState(null); // 'reopen' | 'delete' | null
  const { id } = useParams();
  const [log, setLog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [canFix, setCanFix] = useState(false);   // power: delete or reopen logs
  const [canCash, setCanCash] = useState(false); // power: confirm cash/cheque collected
  const [deleting, setDeleting] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [markingComplete, setMarkingComplete] = useState(false);

  // Amendment 1: header edit (driver/foreman/loader/plate/date), only while not completed
  const [driversList, setDriversList] = useState([]);
  const [allPeople, setAllPeople] = useState([]);
  const [crewRules, setCrewRules] = useState([]); // Wheels rules from LHG Journey (who goes in which box) // for the loader dropdown (regular loaders first, then everyone else)
  const [headerError, setHeaderError] = useState('');
  const [foremenList, setForemenList] = useState([]);
  const [editingHeader, setEditingHeader] = useState(false);
  const [headerForm, setHeaderForm] = useState(null);

  // Small "add new item" inputs for the editable sections
  // Latest amendment: From Delivery is now Money (Cash or Cheque) or Stocks.
  const [newFromDelivery, setNewFromDelivery] = useState({ type: 'stock', customer: '', doNumber: '', chequeNumber: '', description: '', cashAmount: '' });
  const [newMissionTask, setNewMissionTask] = useState('');
  const [newError, setNewError] = useState({ errorType: '', department: '', invoice: '', description: '' });
  const [newToDelivery, setNewToDelivery] = useState({ invoice: '', customer: '', amount: '' });
  const [newUndelivered, setNewUndelivered] = useState({ invoice: '', customer: '', amount: '' });

  useEffect(() => {
    load();
    loadPeople();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function loadPeople() {
    const { data } = await supabase.from('people').select('id, name, role, department, position, employee_id').eq('active', true).order('name');
    if (data) {
      setDriversList(data.filter((p) => p.role === 'driver'));
      setForemenList(data.filter((p) => p.role === 'foreman'));
      setAllPeople(data);
      const { data: rules } = await supabase.from('app_name_rules').select('slot, department, position').eq('app_key', 'wheels');
      setCrewRules(rules || []);
    }
  }

  async function load() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.replace('/login');
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    setIsAdmin(isAdminUser(user));
    setCanFix(hasPower(user, 'wheels_delete'));
    setCanCash(hasPower(user, 'wheels_cash'));

    const { data, error } = await supabase
      .from('dispatch_logs')
      .select(`
        *,
        to_delivery_items ( id, invoice_number, customer, amount, returned, resolves_undelivered_id, resolves_error_id ),
        from_delivery_items ( id, type, customer, do_number, cheque_number, cash_amount, description, collected ),
        mission_items ( id, task, done ),
        status_errors ( id, invoice_number, error_type, department, description, resolved ),
        undelivered_items ( id, invoice_number, customer, amount, resolved )
      `)
      .eq('id', id)
      .single();

    if (error) {
      setLoadError(error.message);
      setLoading(false);
      return;
    }

    setLog(data);
    setLoading(false);
  }

  async function recheckReward() {
    const { data: freshLog } = await supabase
      .from('dispatch_logs')
      .select('to_delivery_total, status_errors ( department, resolved )')
      .eq('id', id)
      .single();
    const qualifies = computeRewardEarned(freshLog.to_delivery_total, freshLog.status_errors);
    await supabase.from('dispatch_logs').update({ reward_earned: qualifies }).eq('id', id);
  }

  // --- Amendment 1: edit header fields, only available while not completed ---
  function startEditHeader() {
    setHeaderForm({
      driver_name: log.driver_name || '',
      foreman_1: log.foreman_1 || '',
      foreman_2: log.foreman_2 || '',
      loader_name: log.loader_name || '',
      plate_number: log.plate_number || '',
      log_date: log.log_date,
    });
    setEditingHeader(true);
  }
  async function saveHeader() {
    setHeaderError('');
    // Anti-abuse: one person can't fill two slots in the same log (the database checks this too).
    const filled = [headerForm.driver_name, headerForm.foreman_1, headerForm.foreman_2, headerForm.loader_name].filter(Boolean);
    if (new Set(filled).size !== filled.length) {
      setHeaderError('The same person can’t be in two places on one log (driver, foreman or loader).');
      return;
    }
    const { error } = await supabase.from('dispatch_logs').update(headerForm).eq('id', id);
    if (error) { setHeaderError(friendly('Couldn’t save: ' + error.message)); return; }
    setEditingHeader(false);
    load();
  }

  // --- COMPLETE: no more manual button. A log flips to COMPLETE on its own, the moment
  // every Mission item is ticked, every Cash/Cheque entry is Collected, and there's no
  // unresolved Status error or undelivered DO left (checked by a database trigger after
  // each of those actions — this page just reloads afterwards to show the new state).
  // Reopening is the one thing that still needs a person to do it on purpose, and only
  // someone with the "reopen/delete" power (admin always has it) can do it.
  async function reopenLog() {
    if (!canFix) return;
    setReopening(true);
    const { error } = await supabase.rpc('wheels_reopen_log', { log_id: id });
    setReopening(false);
    setDialog(null);
    if (error) { toast.error(error); return; }
    load();
  }

  // Fallback for the one case nothing else triggers: a day with no Mission ticks, no
  // Cash/Cheque to collect, no errors — just To Delivery, all ticked back. The database
  // still has the final say (it blocks this the same way it blocks the automatic checks
  // if anything is actually outstanding), so this button can't skip anything either.
  async function markComplete() {
    setMarkingComplete(true);
    const { error } = await supabase.from('dispatch_logs').update({ completed: true }).eq('id', id);
    setMarkingComplete(false);
    if (error) { toast.error(error); return; }
    load();
  }

  // --- Amendment: Undelivered DO — same fields as To Delivery, add-only.
  // No manual resolve here anymore: it can ONLY be resolved by re-delivering it
  // as an "Unresolved DO" on a new tracker's To Delivery section.
  async function addUndelivered() {
    if (!newUndelivered.invoice || !newUndelivered.customer || !newUndelivered.amount) return;
    await supabase.from('undelivered_items').insert({
      dispatch_log_id: id,
      invoice_number: `DO-${newUndelivered.invoice}`,
      customer: newUndelivered.customer,
      amount: parseFloat(newUndelivered.amount),
      resolved: false,
    });
    setNewUndelivered({ invoice: '', customer: '', amount: '' });
    load();
  }

  async function toggleReturned(itemId, current) {
    await supabase.from('to_delivery_items').update({ returned: !current }).eq('id', itemId);
    load();
  }

  async function addToDelivery() {
    if (!newToDelivery.invoice || !newToDelivery.customer || !newToDelivery.amount) return;
    await supabase.from('to_delivery_items').insert({
      dispatch_log_id: id,
      invoice_number: `DO-${newToDelivery.invoice}`,
      customer: newToDelivery.customer,
      amount: parseFloat(newToDelivery.amount),
      returned: false,
    });
    const { data: items } = await supabase.from('to_delivery_items').select('amount').eq('dispatch_log_id', id);
    const newTotal = items.reduce((sum, r) => sum + Number(r.amount), 0);
    await supabase.from('dispatch_logs').update({ to_delivery_total: newTotal, header_amount: newTotal }).eq('id', id);
    setNewToDelivery({ invoice: '', customer: '', amount: '' });
    await recheckReward();
    load();
  }

  // --- Latest amendment: From Delivery is Money (Cash or Cheque) or Stocks, add only, no delete.
  // Cash's DO is picked from this tracker's own To Delivery list, but can be left blank —
  // customers sometimes pay cash for a PREVIOUS day's DO, not necessarily today's.
  // Cheque gets its own Cheque Number instead (free text — one cheque can cover several DOs).
  async function addFromDelivery() {
    const r = newFromDelivery;
    if (r.type === 'cash' && !(r.customer && r.cashAmount)) return;
    if (r.type === 'cheque' && !(r.customer && r.chequeNumber && r.cashAmount)) return;
    if (r.type === 'stock' && !(r.customer && r.doNumber && r.description)) return;
    await supabase.from('from_delivery_items').insert({
      dispatch_log_id: id,
      type: r.type,
      customer: r.customer,
      do_number: r.type === 'stock' ? `DO-${r.doNumber}` : (r.type === 'cash' && r.doNumber ? `DO-${r.doNumber}` : null),
      cheque_number: r.type === 'cheque' ? r.chequeNumber : null,
      cash_amount: r.type === 'cash' || r.type === 'cheque' ? r.cashAmount : null,
      description: r.type === 'stock' ? r.description : null,
      collected: false,
    });
    setNewFromDelivery({ type: 'stock', customer: '', doNumber: '', chequeNumber: '', description: '', cashAmount: '' });
    load();
  }
  // Needs the "confirm cash/cheque collected" power — checked inside the database (migration 14).
  async function toggleCollected(itemId, current) {
    const { error } = await supabase.rpc('wheels_set_collected', { item_id: itemId, val: !current });
    if (error) toast.error(error);
    load();
  }

  async function toggleMissionDone(itemId, current) {
    await supabase.from('mission_items').update({ done: !current }).eq('id', itemId);
    load();
  }
  async function addMission() {
    if (!newMissionTask.trim()) return;
    await supabase.from('mission_items').insert({ dispatch_log_id: id, task: newMissionTask.trim(), done: false });
    setNewMissionTask('');
    load();
  }

  async function addError() {
    if (!newError.errorType || !newError.department) return;
    await supabase.from('status_errors').insert({
      dispatch_log_id: id,
      invoice_number: newError.invoice || '',
      error_type: newError.errorType,
      department: newError.department,
      description: newError.description || null,
      resolved: false,
    });
    setNewError({ errorType: '', department: '', invoice: '', description: '' });
    await recheckReward();
    load();
  }
  async function toggleResolved(errorId, currentlyResolved) {
    await supabase.from('status_errors').update({ resolved: !currentlyResolved }).eq('id', errorId);
    await recheckReward();
    load();
  }

  async function deleteLog() {
    setDeleting(true);
    const { error } = await supabase.rpc('wheels_delete_log', { log_id: id }); // checks the power in the database
    if (error) {
      toast.error(error);
      setDeleting(false);
      setDialog(null);
    } else {
      router.push('/dashboard');
    }
  }

  if (loading) return <Shell title="Dispatch log" back="/dashboard" backLabel="Lorry"><SkeletonList rows={4} /></Shell>;
  if (loadError) return (
    <Shell title="Dispatch log" back="/dashboard" backLabel="Lorry">
      <Highlight tone="rose">Could not load this log. {friendly(loadError)}</Highlight>
    </Shell>
  );
  if (!log) return <Shell title="Dispatch log" back="/dashboard" backLabel="Lorry"><p className="text-muted">Log not found.</p></Shell>;

  const locked = log.completed;

  // What's still outstanding, if anything — shown as a quiet checklist while the log is open.
  // Completion is manual: "Mark As Complete" is clickable only when nothing is outstanding
  // below. The database enforces the same rule independently, so it can't be bypassed.
  const undoneMissions = log.mission_items.filter((m) => !m.done).length;
  const unreturnedToDelivery = log.to_delivery_items.filter((t) => !t.returned).length;
  const uncollectedMoney = log.from_delivery_items.filter((f) => (f.type === 'cash' || f.type === 'cheque') && !f.collected).length;
  const unresolvedErrors = log.status_errors.filter((e) => !e.resolved && e.invoice_number !== 'DO-0').length;
  const unresolvedUndelivered = log.undelivered_items.filter((u) => !u.resolved && u.invoice_number !== 'DO-0').length;
  const outstandingCount = undoneMissions + unreturnedToDelivery + uncollectedMoney + unresolvedErrors + unresolvedUndelivered;

  return (
    <Shell title="Dispatch log" back="/dashboard" backLabel="Lorry">
        {/* HEADER — Amendment 2: date is now the biggest element */}
        <section className="bg-navy text-white rounded-2xl p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-2xl font-bold text-white leading-tight">
                {new Date(log.log_date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
              <p className="text-sm text-white/70 mt-0.5">{log.driver_name}</p>
              {(log.foreman_1 || log.foreman_2) && (
                <p className="text-xs text-white/70 mt-1">Foreman: {[log.foreman_1, log.foreman_2].filter(Boolean).join(' · ')}</p>
              )}
              {log.loader_name && <p className="text-xs text-white/70 mt-0.5">Loader: {log.loader_name}</p>}
              {log.plate_number && <p className="text-xs text-white/70 mt-0.5">Plate: {log.plate_number}</p>}
            </div>
            <div className="flex flex-col items-end gap-1.5">
              {log.reward_earned && <span className="bg-pine-soft text-pine-dark text-xs font-semibold px-3 py-1 rounded-full">RM50 Bonus</span>}
              <span className={`text-xs font-semibold px-3 py-1 rounded-full ${locked ? 'bg-pine-soft text-pine-dark' : 'bg-amber-soft text-amber-ink'}`}>
                {locked ? 'COMPLETE' : 'In Progress'}
              </span>
            </div>
          </div>
          <p className="text-sm text-white mt-3">Total Amount: <strong>RM {Number(log.header_amount).toLocaleString()}</strong></p>

          {/* Amendment 1: header edit, only while not completed */}
          {!locked && !editingHeader && (
            <button onClick={startEditHeader} className="mt-3 bg-white text-ink text-sm font-semibold px-4 min-h-[44px] rounded-xl">
              Edit driver / foreman / loader / plate / date
            </button>
          )}
          {!locked && editingHeader && headerForm && (
            <div className="mt-4 pt-4 border-t border-white/20 text-ink grid grid-cols-1 sm:grid-cols-3 gap-2">
              <CrewSelect slot="driver" value={headerForm.driver_name} onChange={(v) => setHeaderForm({ ...headerForm, driver_name: v })} people={allPeople} rules={crewRules} taken={[headerForm.foreman_1, headerForm.foreman_2, headerForm.loader_name]} placeholder="Select driver" />
              <CrewSelect slot="foreman" value={headerForm.foreman_1} onChange={(v) => setHeaderForm({ ...headerForm, foreman_1: v })} people={allPeople} rules={crewRules} taken={[headerForm.driver_name, headerForm.foreman_2, headerForm.loader_name]} placeholder="Select foreman 1" />
              <CrewSelect slot="foreman" value={headerForm.foreman_2} onChange={(v) => setHeaderForm({ ...headerForm, foreman_2: v })} people={allPeople} rules={crewRules} taken={[headerForm.driver_name, headerForm.foreman_1, headerForm.loader_name]} placeholder="Select foreman 2" />
              <CrewSelect slot="loader" value={headerForm.loader_name} onChange={(v) => setHeaderForm({ ...headerForm, loader_name: v })} people={allPeople} rules={crewRules} taken={[headerForm.driver_name, headerForm.foreman_1, headerForm.foreman_2]} placeholder="No loader" />
              <input value={headerForm.plate_number} onChange={(e) => setHeaderForm({ ...headerForm, plate_number: e.target.value })} className="input" placeholder="Plate number" />
              <input type="date" value={headerForm.log_date} onChange={(e) => setHeaderForm({ ...headerForm, log_date: e.target.value })} className="input" />
              {headerError && <div className="sm:col-span-3"><Highlight tone="rose">{headerError}</Highlight></div>}
              <div className="sm:col-span-3 flex gap-2 mt-1">
                <Button onClick={saveHeader}>Save changes</Button>
                <Button variant="secondary" onClick={() => setEditingHeader(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </section>

        {/* To Delivery */}
        <DetailSection title="To Delivery — mark arrived back">
          {log.to_delivery_items.length === 0 && <Empty />}
          {log.to_delivery_items.map((item) => (
            <label key={item.id} className="flex items-center justify-between gap-3 min-h-[44px] border-b border-line last:border-0 cursor-pointer">
              <span className="flex items-center gap-3 text-sm min-w-0">
                <input type="checkbox" checked={item.returned} disabled={locked} onChange={() => toggleReturned(item.id, item.returned)} />
                <span className={`truncate ${item.returned ? 'text-muted' : ''}`}>{item.invoice_number} — {item.customer}</span>
              </span>
              <span className="font-semibold text-sm whitespace-nowrap">RM {Number(item.amount).toLocaleString()}</span>
            </label>
          ))}
          {!locked && (
            <>
              <p className="text-xs text-muted mt-4 mb-2">Add another DO:</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <InvoiceInput value={newToDelivery.invoice} onChange={(v) => setNewToDelivery({ ...newToDelivery, invoice: v })} />
                <input value={newToDelivery.customer} onChange={(e) => setNewToDelivery({ ...newToDelivery, customer: e.target.value })}
                  className="input" placeholder="Customer" />
                <input type="number" step="0.01" value={newToDelivery.amount} onChange={(e) => setNewToDelivery({ ...newToDelivery, amount: e.target.value })}
                  className="input" placeholder="Amount (RM)" />
              </div>
              <button onClick={addToDelivery} className="mt-2 text-pine border border-pine/40 hover:bg-pine-soft text-sm font-semibold px-4 min-h-[44px] rounded-xl">
                + Add DO
              </button>
            </>
          )}
        </DetailSection>

        {/* Amendment: Undelivered DO — DOs assigned to this driver that never got attempted */}
        <DetailSection title="Undelivered DO">
          <p className="text-xs text-muted mb-3">
            DOs assigned to this driver that never even got delivered. Can only be resolved by
            re-delivering it as an "Unresolved DO" on a new tracker's To Delivery section.
          </p>
          {log.undelivered_items.length === 0 && <Empty />}
          {log.undelivered_items.map((item) => (
            <div key={item.id} className="flex items-center justify-between py-1.5 border-b border-line last:border-0">
              <div className="text-sm">
                <p className="font-medium text-ink">{item.invoice_number} — {item.customer}</p>
                <p className="text-xs text-muted">RM {Number(item.amount).toLocaleString()}</p>
              </div>
              <span className={`text-xs font-semibold px-3 py-1 rounded-full shrink-0 ml-2 ${
                item.resolved ? 'bg-pine-soft text-pine-dark' : 'bg-amber-soft text-amber-ink'
              }`}>
                {item.resolved ? 'Resolved' : (item.invoice_number === 'DO-0' ? 'Not tracked' : 'Pending')}
              </span>
            </div>
          ))}
          {!locked && (
            <>
              <p className="text-xs text-muted mt-4 mb-2">Add an undelivered DO:</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <InvoiceInput value={newUndelivered.invoice} onChange={(v) => setNewUndelivered({ ...newUndelivered, invoice: v })} />
                <input value={newUndelivered.customer} onChange={(e) => setNewUndelivered({ ...newUndelivered, customer: e.target.value })}
                  className="input" placeholder="Customer" />
                <input type="number" step="0.01" value={newUndelivered.amount} onChange={(e) => setNewUndelivered({ ...newUndelivered, amount: e.target.value })}
                  className="input" placeholder="Amount (RM)" />
              </div>
              <button onClick={addUndelivered} className="mt-2 text-amber-ink border border-amber/40 hover:bg-amber-soft text-sm font-semibold px-4 min-h-[44px] rounded-xl">
                + Add Undelivered DO
              </button>
            </>
          )}
        </DetailSection>

        {/* Mission — moved ahead of From Delivery (latest amendment) */}
        <DetailSection title="Mission">
          {log.mission_items.length === 0 && <Empty />}
          {log.mission_items.map((item) => (
            <label key={item.id} className="flex items-center gap-3 text-sm min-h-[48px] border-b border-line last:border-0 cursor-pointer">
              <input type="checkbox" checked={item.done} disabled={locked} onChange={() => toggleMissionDone(item.id, item.done)} />
              <span className={item.done ? 'line-through text-muted' : ''}>{item.task}</span>
            </label>
          ))}
          {!locked && (
            <div className="flex gap-2 mt-3">
              <input value={newMissionTask} onChange={(e) => setNewMissionTask(e.target.value)}
                className="input flex-1" placeholder="Add a mission item" />
              <Button onClick={addMission} className="!min-h-[44px]">Add</Button>
            </div>
          )}
        </DetailSection>

        {/* From Delivery — Money (Cash/Cheque) or Stocks (latest amendment) */}
        <DetailSection title="From Delivery">
          {log.from_delivery_items.length === 0 && <Empty />}
          {log.from_delivery_items.map((item) => (
            <div key={item.id} className="py-2 border-b border-line last:border-0">
              {item.type === 'cash' || item.type === 'cheque' ? (
                <div className="flex items-center justify-between">
                  <div className="text-sm">
                    <p className="font-medium text-ink">
                      {item.type === 'cash' ? 'Cash' : 'Cheque'} {item.cash_amount} — {item.customer}
                    </p>
                    <p className="text-xs text-muted">
                      {item.type === 'cash' ? (item.do_number || 'No DO (previous day)') : `Cheque No. ${item.cheque_number}`}
                    </p>
                  </div>
                  {canCash && !locked ? (
                    <button
                      onClick={() => toggleCollected(item.id, item.collected)}
                      className={`text-xs font-semibold px-3 min-h-[44px] rounded-full shrink-0 ml-2 ${item.collected ? 'bg-pine-soft text-pine-dark' : 'bg-amber-soft text-amber-ink'}`}
                    >
                      {item.collected ? 'Collected' : 'Pending — mark collected'}
                    </button>
                  ) : (
                    <span className={`text-xs font-semibold px-3 min-h-[44px] rounded-full shrink-0 ml-2 ${item.collected ? 'bg-pine-soft text-pine-dark' : 'bg-amber-soft text-amber-ink'}`}>
                      {item.collected ? 'Collected' : 'Pending'}
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-sm">
                  <p className="font-medium text-ink">{item.customer} — {item.do_number}</p>
                  <p className="text-xs text-muted">{item.description}</p>
                </div>
              )}
            </div>
          ))}

          {!locked && (
            <div className="mt-4">
              {/* Top level: Money or Stocks */}
              <div className="grid grid-cols-2 gap-2 mb-2">
                <button type="button"
                  onClick={() => setNewFromDelivery({ ...newFromDelivery, type: newFromDelivery.type === 'stock' ? 'cash' : newFromDelivery.type })}
                  className={`text-sm font-semibold min-h-[44px] rounded-xl border ${newFromDelivery.type !== 'stock' ? 'bg-pine text-white border-pine' : 'bg-white text-ink border-line'}`}>
                  Money
                </button>
                <button type="button" onClick={() => setNewFromDelivery({ ...newFromDelivery, type: 'stock' })}
                  className={`text-sm font-semibold min-h-[44px] rounded-xl border ${newFromDelivery.type === 'stock' ? 'bg-pine text-white border-pine' : 'bg-white text-ink border-line'}`}>
                  Stocks
                </button>
              </div>

              {/* Second level, only for Money: Cash or Cheque */}
              {newFromDelivery.type !== 'stock' && (
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <button type="button" onClick={() => setNewFromDelivery({ ...newFromDelivery, type: 'cash' })}
                    className={`text-sm font-semibold min-h-[44px] rounded-xl border ${newFromDelivery.type === 'cash' ? 'bg-pine text-white border-pine' : 'bg-white text-ink border-line'}`}>
                    Cash
                  </button>
                  <button type="button" onClick={() => setNewFromDelivery({ ...newFromDelivery, type: 'cheque' })}
                    className={`text-sm font-semibold min-h-[44px] rounded-xl border ${newFromDelivery.type === 'cheque' ? 'bg-pine text-white border-pine' : 'bg-white text-ink border-line'}`}>
                    Cheque
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input value={newFromDelivery.customer} onChange={(e) => setNewFromDelivery({ ...newFromDelivery, customer: e.target.value })}
                  className="input" placeholder="Customer" />

                {newFromDelivery.type === 'cash' && (() => {
                  const availableDOs = [...new Set(log.to_delivery_items.filter((r) => r.invoice_number).map((r) => r.invoice_number))];
                  return (
                    <div>
                      <select
                        value={newFromDelivery.doNumber ? `DO-${newFromDelivery.doNumber}` : ''}
                        onChange={(e) => setNewFromDelivery({ ...newFromDelivery, doNumber: e.target.value ? e.target.value.replace(/^DO-/, '') : '' })}
                        className="input"
                      >
                        <option value="">Leave blank if no DO</option>
                        {availableDOs.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  );
                })()}
                {newFromDelivery.type === 'cheque' && (
                  <input value={newFromDelivery.chequeNumber} onChange={(e) => setNewFromDelivery({ ...newFromDelivery, chequeNumber: e.target.value })}
                    className="input" placeholder="Cheque Number" />
                )}
                {newFromDelivery.type === 'stock' && (
                  <InvoiceInput value={newFromDelivery.doNumber || ''} onChange={(v) => setNewFromDelivery({ ...newFromDelivery, doNumber: v })} />
                )}

                {newFromDelivery.type === 'stock' ? (
                  <input value={newFromDelivery.description} onChange={(e) => setNewFromDelivery({ ...newFromDelivery, description: e.target.value })}
                    className="input" placeholder="Describe the stock" />
                ) : (
                  <input value={newFromDelivery.cashAmount} onChange={(e) => setNewFromDelivery({ ...newFromDelivery, cashAmount: e.target.value })}
                    className="input" placeholder="e.g. RM500 or USD100" />
                )}
              </div>
              {newFromDelivery.type === 'cash' && (
                <p className="text-xs text-muted mt-1">Leave blank if no DO — e.g. customer is paying cash for a previous day's DO.</p>
              )}
              <button onClick={addFromDelivery} className="mt-2 text-pine border border-pine/40 hover:bg-pine-soft text-sm font-semibold px-4 min-h-[44px] rounded-xl">
                + Add
              </button>
            </div>
          )}
        </DetailSection>

        {/* Status */}
        <DetailSection title="Status">
          {log.status_errors.length === 0 && <p className="text-sm text-pine mb-3">No errors flagged.</p>}
          {log.status_errors.map((err) => (
            <div key={err.id} className="flex items-center justify-between py-2 border-b border-line last:border-0">
              <div className="text-sm">
                <p className="font-medium text-ink">{err.invoice_number} — {err.error_type}</p>
                <p className="text-muted text-xs">Department: {err.department}</p>
                {err.description && <p className="text-muted text-xs mt-0.5 italic">{err.description}</p>}
              </div>
              <button
                onClick={() => toggleResolved(err.id, err.resolved)}
                disabled={locked}
                className={`text-xs font-semibold px-3 min-h-[44px] rounded-full shrink-0 ml-2 ${
                  err.resolved ? 'bg-pine-soft text-pine-dark' : 'bg-amber-soft text-amber-ink'
                }`}
              >
                {err.resolved ? 'Resolved' : 'Active — mark resolved'}
              </button>
            </div>
          ))}

          {!locked && (
            <>
              <p className="text-xs text-muted mt-4 mb-2">Flag a new error (e.g. found when driver returned):</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select value={newError.errorType} onChange={(e) => setNewError({ ...newError, errorType: e.target.value })} className="input">
                  <option value="">What error?</option>
                  {ERROR_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={newError.department} onChange={(e) => setNewError({ ...newError, department: e.target.value })} className="input">
                  <option value="">Which department's fault?</option>
                  {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={newError.invoice} onChange={(e) => setNewError({ ...newError, invoice: e.target.value })} className="input">
                  <option value="">Which DO?</option>
                  {log.to_delivery_items.map((item) => (
                    <option key={item.id} value={item.invoice_number}>{item.invoice_number}</option>
                  ))}
                </select>
              </div>
              <textarea
                value={newError.description}
                onChange={(e) => setNewError({ ...newError, description: e.target.value })}
                className="input mt-2"
                rows={2}
                placeholder="Describe the special case (optional)"
              />
              <button onClick={addError} className="mt-2 text-amber-ink border border-amber/40 hover:bg-amber-soft text-sm font-semibold px-4 min-h-[44px] rounded-xl">
                + Flag this error
              </button>
              <p className="text-xs text-muted mt-3">
                Sales/Customer errors still allow the RM50 bonus once resolved. Operation/Logistics errors permanently remove the bonus for this log.
              </p>
            </>
          )}
        </DetailSection>

        {/* Manual completion only — button unlocks when everything above is cleared. */}
        <section className={`rounded-2xl p-4 border border-line ${locked ? 'bg-pine-soft' : 'bg-white'}`}>
          {!locked ? (
            <div>
              <p className="text-sm font-semibold text-ink">
                {outstandingCount === 0
                  ? 'Everything is cleared — you can mark this log as complete.'
                  : 'Mark As Complete unlocks once everything below is cleared:'}
              </p>
              {outstandingCount > 0 && (
                <ul className="text-sm text-muted mt-1.5 list-disc list-inside">
                  {unreturnedToDelivery > 0 && <li>{unreturnedToDelivery} To Delivery item(s) not yet ticked back</li>}
                  {undoneMissions > 0 && <li>{undoneMissions} Mission item(s) not yet ticked done</li>}
                  {uncollectedMoney > 0 && <li>{uncollectedMoney} Cash/Cheque entry(ies) not yet marked Collected</li>}
                  {unresolvedErrors > 0 && <li>{unresolvedErrors} unresolved Status error(s)</li>}
                  {unresolvedUndelivered > 0 && <li>{unresolvedUndelivered} undelivered DO(s) still pending</li>}
                </ul>
              )}
              <Button onClick={markComplete} disabled={outstandingCount > 0} busy={markingComplete} busyLabel="Marking complete…" className="mt-3">Mark as complete</Button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-pine-dark">
                Marked COMPLETE — no further changes allowed.
              </p>
              {canFix && (
                <button
                  onClick={() => setDialog('reopen')}
                  disabled={reopening}
                  className="text-xs font-semibold border border-pine/40 text-pine-dark hover:bg-pine/10 px-4 min-h-[44px] rounded-full shrink-0 disabled:opacity-50"
                >
                  {reopening ? 'Reopening…' : 'Reopen for editing'}
                </button>
              )}
            </div>
          )}
        </section>

        {canFix && (
          <button
            onClick={() => setDialog('delete')}
            disabled={deleting}
            className="w-full text-rose bg-white border border-line hover:bg-rose-soft font-semibold min-h-[48px] rounded-xl disabled:opacity-50"
          >
            {deleting ? 'Deleting…' : 'Delete this dispatch log'}
          </button>
        )}

      <ConfirmDialog
        open={dialog === 'reopen'}
        title="Reopen this log?"
        message="It will go back to “In progress” until everything is done again."
        confirmLabel="Reopen"
        busy={reopening}
        onConfirm={reopenLog}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === 'delete'}
        title="Delete this log?"
        message={`Delete this dispatch log for ${log.driver_name}? This cannot be undone.`}
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={deleteLog}
        onCancel={() => setDialog(null)}
      />
    </Shell>
  );
}

function InvoiceInput({ value, onChange }) {
  return (
    <div className="flex items-center min-h-[44px] border border-line rounded-md overflow-hidden bg-white focus-within:border-pine">
      <span className="bg-canvas self-stretch flex items-center px-3 text-sm text-muted font-semibold">DO-</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ''))}
        className="flex-1 px-3 min-h-[44px] focus:outline-none min-w-0 bg-transparent"
        placeholder="06244"
        inputMode="numeric"
      />
    </div>
  );
}

function DetailSection({ title, children }) {
  return (
    <section className="bg-white rounded-2xl p-4 border border-line">
      <h3 className="font-bold text-ink mb-3">{title}</h3>
      {children}
    </section>
  );
}

function Empty() {
  return <p className="text-sm text-muted">Nothing recorded.</p>;
}
