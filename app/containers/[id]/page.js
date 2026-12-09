'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { hasPower, isAdminUser } from '@/lib/access';
import { STEPS, STEP_COLS, NUMBER_COLS, DATE_COLS, attention, currentStep, daysBetween, doneCount, fmtDate, isStepComplete, missingInfo, shipmentYear, stepDone, stepLine, stepPos, todayISO } from '@/lib/containers';
import { SHIPPING_LINES, trackingUrl } from '@/lib/shippingLines';
import { deleteFile, fetchBlob, fmtSize, saveBlob, signedLinks, uploadFiles } from '@/lib/containerFiles';
import Shell from '@/components/Shell';
import { Icon } from '@/components/Icons';
import { Badge, Button, Card, ConfirmDialog, Field, Highlight, Skeleton, inputCls } from '@/components/ui';
import { useToast } from '@/components/Toast';

const CUR = ['USD', 'MYR'];

// ---------- small form pieces ----------
function Tick({ label, checked, onChange }) {
  return (
    <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="w-6 h-6 accent-pine" />
      <span className="text-[15px] font-medium normal-case">{label}</span>
    </label>
  );
}
function Money({ label, amount, cur, onAmount, onCur, fixedMYR }) {
  return (
    <Field label={label}>
      <div className="flex gap-2">
        {fixedMYR ? <div className="min-h-[44px] px-3 flex items-center rounded-md border border-line bg-canvas text-sm font-semibold">MYR</div> : (
          <select value={cur} onChange={(e) => onCur(e.target.value)} className={`${inputCls} !w-24`}>{CUR.map((c) => <option key={c}>{c}</option>)}</select>
        )}
        <input type="number" inputMode="decimal" step="0.01" min="0" value={amount ?? ''} onChange={(e) => onAmount(e.target.value)} className={inputCls} placeholder="0.00" />
      </div>
    </Field>
  );
}
const DateField = ({ label, v, set }) => (
  <Field label={label}><input type="date" value={v || ''} onChange={(e) => set(e.target.value)} className={inputCls} /></Field>
);

function StepForm({ n, d, set, qcPhotos, qcUploading, onQcPick, onDownload, paidBy }) {
  const f = (k) => (v) => set(k, v);
  if (n === 1) return (<>
    <Money label="Deposit amount" amount={d.s1_amount} cur={d.s1_currency} onAmount={f('s1_amount')} onCur={f('s1_currency')} />
    <DateField label="Date paid" v={d.s1_date} set={f('s1_date')} />
    <Tick label="Deposit paid" checked={d.s1_done} onChange={f('s1_done')} />
  </>);
  if (n === 2) return (<>
    <Field label="B/L number"><input value={d.bl_number || ''} onChange={(e) => set('bl_number', e.target.value)} className={inputCls} placeholder="Bill of lading number" /></Field>
    <Field label="Shipping line">
      <input list="lines" value={d.shipping_line || ''} onChange={(e) => set('shipping_line', e.target.value)} className={inputCls} placeholder="e.g. MSC" autoComplete="off" />
      <datalist id="lines">{SHIPPING_LINES.map((l) => <option key={l.name} value={l.name} />)}</datalist>
    </Field>
    <Tick label="B/L step done" checked={d.s2_done} onChange={f('s2_done')} />
  </>);
  if (n === 3) {
    const hasPhoto = qcPhotos.length > 0;
    const free = !!d.s3_no_photo;               // trusted supplier: nothing is required
    const canVerify = hasPhoto || free;
    return (<>
      <Tick label="Trusted supplier: no photo needed" checked={d.s3_no_photo} onChange={f('s3_no_photo')} />
      <div>
        <div className="text-sm font-medium mb-1">Supplier's photos / zip</div>
        <label className={`w-full min-h-[48px] border-[1.5px] border-dashed border-ink/30 rounded-xl flex items-center justify-center gap-2 text-[15px] font-semibold text-pine cursor-pointer ${qcUploading ? 'opacity-50' : ''}`}>
          <Icon name="camera" className="w-[22px] h-[22px]" />{qcUploading ? 'Uploading…' : 'Upload supplier photo'}
          <input type="file" multiple accept="image/*,.zip,application/pdf" className="hidden" onChange={onQcPick} disabled={qcUploading} />
        </label>
        {qcPhotos.map((p) => (
          <div key={p.id} className="flex items-center gap-2 min-h-[44px] text-xs text-muted normal-case">
            <span className="flex-1 min-w-0 truncate">✓ {p.name}</span>
            <button type="button" onClick={() => onDownload(p)} className="min-h-[44px] px-3 text-[13px] font-semibold text-pine">Download</button>
          </div>
        ))}
        {!canVerify && <p className="text-xs text-amber-ink mt-1 normal-case">Upload the supplier's photo first (or tick “Trusted supplier”). Then you can tick “Verified”.</p>}
      </div>
      <Field label="Container number"><input value={d.container_no || ''} onChange={(e) => set('container_no', e.target.value)} className={inputCls} /></Field>
      <Tick label="Verified (same on supplier's photo and shipping line site)" checked={d.s3_container_ok} onChange={canVerify ? f('s3_container_ok') : () => {}} />
      <Field label="Seal / lock number"><input value={d.seal_no || ''} onChange={(e) => set('seal_no', e.target.value)} className={inputCls} /></Field>
      <Tick label="Verified (same on supplier's photo and shipping line site)" checked={d.s3_seal_ok} onChange={canVerify ? f('s3_seal_ok') : () => {}} />
      <Tick label="QC OK" checked={d.s3_done} onChange={(v) => { if (v && !free && !(hasPhoto && d.s3_container_ok && d.s3_seal_ok)) return; set('s3_done', v); }} />
      {!d.s3_done && !free && <p className="text-xs text-muted normal-case">QC OK unlocks after the photo is uploaded and both numbers are verified.</p>}
    </>);
  }
  if (n === 4) return (<>
    <p className="text-xs text-muted normal-case">The ETA itself is changed with “Edit ETA” in the blue card at the top.</p>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Demurrage (Inside port days)"><input type="number" inputMode="numeric" min="0" value={d.free_days_port ?? ''} onChange={(e) => set('free_days_port', e.target.value)} className={inputCls} /></Field>
      <Field label="Detention (Outside port days)"><input type="number" inputMode="numeric" min="0" value={d.free_days_outside ?? ''} onChange={(e) => set('free_days_outside', e.target.value)} className={inputCls} /></Field>
    </div>
    <Tick label="D&D free time done" checked={d.s4_done} onChange={f('s4_done')} />
  </>);
  if (n === 12) return (<>
    <Field label="Permit needed?">
      <select value={d.permit_needed ? 'yes' : 'no'} onChange={(e) => { const yes = e.target.value === 'yes'; set('permit_needed', yes); if (yes && (!d.permits || d.permits.length === 0)) set('permits', [{ agency: '', permit_no: '', expiry_date: '' }]); }} className={inputCls}>
        <option value="no">No</option><option value="yes">Yes</option>
      </select>
    </Field>
    {d.permit_needed && (
      <div className="space-y-3">
        {(d.permits || []).map((p, i) => {
          const upd = (k, v) => set('permits', d.permits.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
          return (
            <div key={i} className="border border-line rounded-xl p-3 bg-white space-y-3">
              <div className="flex items-center justify-between"><span className="text-sm font-bold">Permit {i + 1}</span>
                {d.permits.length > 1 && <button type="button" onClick={() => set('permits', d.permits.filter((_, j) => j !== i))} className="min-h-[44px] px-2 text-[13px] font-semibold text-rose">Remove</button>}</div>
              <Field label="Government agency"><input value={p.agency || ''} onChange={(e) => upd('agency', e.target.value)} className={inputCls} placeholder="e.g. the agency that issues it" /></Field>
              <Field label="Permit number"><input value={p.permit_no || ''} onChange={(e) => upd('permit_no', e.target.value)} className={inputCls} /></Field>
              <Field label="Permit expiry date"><input type="date" value={p.expiry_date || ''} onChange={(e) => upd('expiry_date', e.target.value)} className={inputCls} /></Field>
            </div>
          );
        })}
        <button type="button" onClick={() => set('permits', [...(d.permits || []), { agency: '', permit_no: '', expiry_date: '' }])} className="w-full min-h-[44px] border border-line rounded-xl text-[15px] font-semibold text-pine bg-white">+ Add another permit</button>
      </div>
    )}
    <Tick label="Permit done" checked={d.s12_done} onChange={f('s12_done')} />
  </>);
  if (n === 5) return (<>
    <Money label="Final payment" amount={d.s5_amount} cur={d.s5_currency} onAmount={f('s5_amount')} onCur={f('s5_currency')} />
    <DateField label="Date paid" v={d.s5_date} set={f('s5_date')} />
    <Tick label="Final payment paid" checked={d.s5_done} onChange={f('s5_done')} />
  </>);
  if (n === 6) return (<>
    <Field label="What did you receive?">
      <select value={d.s6_type || ''} onChange={(e) => set('s6_type', e.target.value)} className={inputCls}>
        <option value="">Not chosen</option><option value="physical">Physical documents</option><option value="surrendered">Surrendered B/L</option>
      </select>
    </Field>
    <DateField label="Date received" v={d.s6_date} set={f('s6_date')} />
    <Tick label="Documents received" checked={d.s6_done} onChange={f('s6_done')} />
  </>);
  if (n === 7) return (<>
    <DateField label="Date documents given to Freight Forwarder" v={d.s7_docs_date} set={f('s7_docs_date')} />
    <Money label="Port charges paid to shipping line" amount={d.s7_port_amount} cur={d.s7_port_currency} onAmount={f('s7_port_amount')} onCur={f('s7_port_currency')} />
    <DateField label="Date port charges paid" v={d.s7_port_paid_date} set={f('s7_port_paid_date')} />
    <Tick label="Step done" checked={d.s7_done} onChange={f('s7_done')} />
  </>);
  if (n === 8) return (<>
    <Field label="K1 chit paid by">
      <select value={d.s8_paid_by || ''} onChange={(e) => set('s8_paid_by', e.target.value)} className={inputCls}>
        <option value="">Not chosen</option><option value="us">Us</option><option value="forwarder">Forwarder (we pay them back in step 11)</option>
      </select>
    </Field>
    <DateField label="K1 chit payment date" v={d.s8_date} set={f('s8_date')} />
    <Tick label="K1 chit paid" checked={d.s8_done} onChange={f('s8_done')} />
  </>);
  if (n === 9) return (<>
    <DateField label="Date loaded into warehouse" v={d.s9_inbound_date} set={f('s9_inbound_date')} />
    <Money label="Labour fee" amount={d.s9_labour_fee} fixedMYR onAmount={f('s9_labour_fee')} />
    <Tick label="Inbound done" checked={d.s9_done} onChange={f('s9_done')} />
  </>);
  if (n === 10) return (<>
    <Tick label="Physical filing done" checked={d.s10_physical} onChange={f('s10_physical')} />
    <Tick label="Google Drive filing done" checked={d.s10_drive} onChange={f('s10_drive')} />
    <Tick label="Filing done" checked={d.s10_done} onChange={f('s10_done')} />
  </>);
  return (<>
    {paidBy === 'forwarder' && <Highlight tone="sky" icon="wallet">The Forwarder paid the customs tax (K1 chit) for us. Include it in this payment together with the forwarding fee.</Highlight>}
    <Money label="Amount paid to Freight Forwarder" amount={d.s11_amount} cur={d.s11_currency} onAmount={f('s11_amount')} onCur={f('s11_currency')} />
    <DateField label="Date paid" v={d.s11_date} set={f('s11_date')} />
    <Tick label="Paid" checked={d.s11_done} onChange={f('s11_done')} />
  </>);
}

export default function ShipmentPage() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();
  const fileRef = useRef(null);
  const [allowed, setAllowed] = useState(null);
  const [userId, setUserId] = useState(null);
  const [row, setRow] = useState(null);
  const [files, setFiles] = useState([]);
  const [links, setLinks] = useState({});
  const [permits, setPermits] = useState([]);
  const [busyFile, setBusyFile] = useState(null);
  const [qcUploading, setQcUploading] = useState(false);
  const [open, setOpen] = useState(null);       // step number being edited
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [head, setHead] = useState(null);       // invoice details editor
  const [delOpen, setDelOpen] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [etaEdit, setEtaEdit] = useState(null);   // new ETA being typed, or null when the box is closed

  async function load() {
    const { data, error } = await supabase.from('container_shipments').select('*').eq('id', id).maybeSingle();
    if (error || !data) { toast.error(error || 'Shipment not found.'); router.replace('/containers'); return; }
    setRow(data);
    const { data: fl } = await supabase.from('container_files').select('*').eq('shipment_id', id).order('created_at', { ascending: false });
    setFiles(fl || []);
    setLinks(await signedLinks(fl || []));
    const { data: pm } = await supabase.from('container_permits').select('agency, permit_no, expiry_date').eq('shipment_id', id).order('created_at');
    setPermits(pm || []);
  }
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUserId(user?.id || null);
      const ok = hasPower(user, 'wheels_containers');
      setAllowed(ok);
      setIsAdmin(isAdminUser(user));
      if (!ok) return;
      await load();
      const { data } = await supabase.from('container_suppliers').select('name').order('name');
      setSuppliers((data || []).map((s) => s.name));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (allowed === false) {
    return <Shell title="Shipment" back="/containers" backLabel="Container inbound"><Highlight tone="sky" icon="lock">You don’t have permission to open this. Ask Liau.</Highlight></Shell>;
  }
  if (!row) return <Shell title="Shipment" back="/containers" backLabel="Container inbound"><Skeleton className="h-40" /><Skeleton className="h-64" /></Shell>;

  const today = todayISO();
  const why = attention(row, today);
  const missing = missingInfo(row);
  const cur = currentStep(row);
  const toEta = row.eta ? daysBetween(today, row.eta) : null;
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const lockedSet = new Set(row.locked_steps || []);
  const ctxFor = () => ({ permits, qcPhotos: files.filter((x) => x.step === 3) });
  const isLocked = (n) => row.completed || (lockedSet.has(n) && isStepComplete(row, n, ctxFor()));

  async function lockStep(n, on) {
    const next = on ? [...new Set([...(row.locked_steps || []), n])] : (row.locked_steps || []).filter((x) => x !== n);
    const { error } = await supabase.from('container_shipments').update({ locked_steps: next }).eq('id', id);
    if (error) throw error;
  }
  async function unlock(n) {
    try { await lockStep(n, false); toast('Unlocked'); await load(); } catch (e) { toast.error(e); }
  }
  async function setComplete(on) {
    setSaving(true);
    try {
      const { error } = await supabase.from('container_shipments').update({ completed: on, completed_at: on ? new Date().toISOString() : null }).eq('id', id);
      if (error) throw error;
      toast(on ? 'Container complete' : 'Reopened');
      setCompleteOpen(false);
      await load();
    } catch (e) { toast.error(e); }
    setSaving(false);
  }

  async function openStep(n) {
    if (open === n) { setOpen(null); return; }
    if (isLocked(n)) { toast(row.completed ? 'This container is complete' : 'This step is complete and locked. Only the admin can unlock it.'); return; }
    const d = {};
    STEP_COLS[n].forEach((c) => { d[c] = row[c]; });
    if (n === 12) {
      const { data: pm } = await supabase.from('container_permits').select('agency, permit_no, expiry_date').eq('shipment_id', id).order('created_at');
      d.permits = (pm || []).map((p) => ({ agency: p.agency || '', permit_no: p.permit_no || '', expiry_date: p.expiry_date || '' }));
      if (d.permit_needed && d.permits.length === 0) d.permits = [{ agency: '', permit_no: '', expiry_date: '' }];
    }
    setDraft(d); setOpen(n);
  }

  async function saveStep(n) {
    setSaving(true);
    try {
      const patch = {};
      STEP_COLS[n].forEach((c) => {
        let v = draft[c];
        if (NUMBER_COLS.includes(c)) v = v === '' || v === null || v === undefined ? null : Number(v);
        else if (DATE_COLS.includes(c)) v = v || null;
        else if (typeof v === 'string') v = v.trim() || null;
        patch[c] = v;
      });
      if (n === 6 && !patch.s6_type) patch.s6_type = null;
      const { error } = await supabase.from('container_shipments').update(patch).eq('id', id);
      if (error) throw error;
      if (n === 12) {
        await supabase.from('container_permits').delete().eq('shipment_id', id);
        const rows = (patch.permit_needed ? draft.permits || [] : []).filter((p) => p.agency?.trim() || p.permit_no?.trim() || p.expiry_date)
          .map((p) => ({ shipment_id: id, agency: p.agency?.trim() || null, permit_no: p.permit_no?.trim() || null, expiry_date: p.expiry_date || null }));
        if (rows.length) { const { error: pe } = await supabase.from('container_permits').insert(rows); if (pe) throw pe; }
      }
      const freshRow = { ...row, ...patch };
      const freshPermits = n === 12 ? (patch.permit_needed ? (draft.permits || []).filter((p) => p.agency?.trim() || p.permit_no?.trim() || p.expiry_date) : []) : permits;
      await lockStep(n, isStepComplete(freshRow, n, { permits: freshPermits, qcPhotos: files.filter((x) => x.step === 3) }));
      toast('Saved');
      setOpen(null);
      await load();
    } catch (e) { toast.error(e); }
    setSaving(false);
  }

  // date = a new ETA, or null to make the ETA "not known" again
  async function saveEta(date) {
    setSaving(true);
    const patch = date ? { eta: date, eta_checked_on: today } : { eta: null };
    const { error } = await supabase.from('container_shipments').update(patch).eq('id', id);
    setSaving(false);
    if (error) { toast.error(error); return; }
    toast(date ? 'ETA saved' : 'ETA cleared');
    setEtaEdit(null);
    await load();
  }

  async function saveHead() {
    setSaving(true);
    try {
      const supplier = (head.supplier_name || '').trim();
      const { error } = await supabase.from('container_shipments').update({
        supplier_name: supplier || null, invoice_number: (head.invoice_number || '').trim() || null,
        invoice_date: head.invoice_date || null, invoice_items: (head.invoice_items || '').trim() || null,
      }).eq('id', id);
      if (error) throw error;
      if (supplier && !suppliers.some((s) => s.toLowerCase() === supplier.toLowerCase())) {
        await supabase.from('container_suppliers').insert({ name: supplier });
        setSuppliers([...suppliers, supplier]);
      }
      await lockStep(0, isStepComplete({ ...row, supplier_name: supplier, invoice_number: head.invoice_number.trim(), invoice_date: head.invoice_date }, 0));
      toast('Saved'); setHead(null); await load();
    } catch (e) { toast.error(e); }
    setSaving(false);
  }

  async function onPick(e) {
    const picked = Array.from(e.target.files); e.target.value = '';
    if (!picked.length) return;
    setUploading(true);
    const res = await uploadFiles(id, picked, userId);
    setUploading(false);
    if (res.failed.length) toast.error(`These did not upload: ${res.failed.join(', ')}`); else toast(`${res.ok} file${res.ok === 1 ? '' : 's'} added`);
    await load();
  }

  async function onQcPick(e) {
    const picked = Array.from(e.target.files); e.target.value = '';
    if (!picked.length) return;
    setQcUploading(true);
    const res = await uploadFiles(id, picked, userId, 3);
    setQcUploading(false);
    if (res.failed.length) toast.error(`These did not upload: ${res.failed.join(', ')}`); else toast(`${res.ok} photo${res.ok === 1 ? '' : 's'} added`);
    await load();
  }

  async function downloadFile(f) {
    setBusyFile(f.id);
    try { saveBlob(await fetchBlob(f), f.name); } catch (e) { toast.error(e.message || e); }
    setBusyFile(null);
  }

  async function removeShipment() {
    setSaving(true);
    try {
      const paths = files.map((f) => f.path);
      if (paths.length) await supabase.storage.from('containers').remove(paths);
      const { error } = await supabase.from('container_shipments').delete().eq('id', id);
      if (error) throw error;
      toast('Shipment deleted');
      router.replace('/containers');
    } catch (e) { toast.error(e); setSaving(false); setDelOpen(false); }
  }

  const title = row.supplier_name || 'Supplier not set';
  const sub = [row.invoice_number && `INV ${row.invoice_number}`, row.bl_number && `BL ${row.bl_number}`].filter(Boolean).join(' · ');

  return (
    <Shell title={title} subtitle={sub || 'No invoice details yet'} back={`/containers/year/${shipmentYear(row)}`} backLabel={`Containers ${shipmentYear(row)}`}>
      {why.map((w) => <Highlight key={w.key} tone={w.tone === 'sky' ? 'sky' : w.tone}>{w.text}</Highlight>)}
      {missing.length > 0 && <Highlight tone="amber">Info not complete: add {missing.join(', ')}.</Highlight>}

      {/* ETA card */}
      <div className="bg-navy text-white rounded-2xl p-4">
        <div className="text-[13px] text-white/70">Estimated arrival (ETA)</div>
        <div className="text-[28px] font-bold leading-tight">{row.eta ? fmtDate(row.eta) : 'Not set yet'}</div>
        <div className="text-[13px] text-white/70 mt-0.5">
          {toEta !== null && !row.s9_done ? (toEta >= 0 ? `in ${toEta} day${toEta === 1 ? '' : 's'}` : `passed ${-toEta} day${toEta === -1 ? '' : 's'} ago`) : ''}
          {row.free_days_port != null ? ` · ${row.free_days_port} demurrage days` : ''}
        </div>
        <div className="text-xs text-white/70 mt-1">{row.eta_checked_on ? `Last checked ${fmtDate(row.eta_checked_on)}` : 'Not checked on the shipping line site yet'}</div>
        <div className="flex flex-wrap gap-2 mt-3">
          {row.shipping_line
            ? <a href={trackingUrl(row.shipping_line)} target="_blank" rel="noopener noreferrer" className="min-h-[44px] px-4 rounded-xl bg-white text-navy text-[15px] font-semibold inline-flex items-center">Open {row.shipping_line} site</a>
            : <span className="text-xs text-white/70 normal-case self-center">Add the shipping line in step 2 to get the “Open site” button.</span>}
        </div>
        {!row.completed && etaEdit === null && (
          <button onClick={() => setEtaEdit(row.eta || today)} className="min-h-[44px] px-4 mt-2 rounded-xl border border-white/40 text-[15px] font-semibold">Edit ETA</button>
        )}
        {etaEdit !== null && (
          <div className="bg-white/10 rounded-xl p-3 mt-3 space-y-2">
            <div className="text-xs text-white/70">New ETA date</div>
            <input type="date" value={etaEdit} onChange={(e) => setEtaEdit(e.target.value)} className="w-full min-h-[44px] px-3 rounded-md bg-white text-ink" />
            <div className="flex gap-2">
              <button onClick={() => saveEta(etaEdit)} disabled={saving || !etaEdit} className="min-h-[44px] px-5 rounded-xl bg-pine text-white text-[15px] font-semibold disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
              <button onClick={() => setEtaEdit(null)} className="min-h-[44px] px-4 text-[15px] font-semibold text-white/80">Cancel</button>
              {row.eta && <button onClick={() => saveEta(null)} disabled={saving} className="min-h-[44px] px-4 text-[15px] font-semibold text-white/80 ml-auto">Clear ETA</button>}
            </div>
          </div>
        )}
        {row.bl_number && <p className="text-xs text-white/70 mt-2 normal-case">B/L number to type on the site: {row.bl_number}</p>}
      </div>

      {/* Circle - line - circle */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <div className="font-bold">Progress</div>
        </div>
        <div className="overflow-x-auto -mx-1 px-1 pb-1">
          <div className="flex items-center min-w-max">
            {STEPS.map((s, i) => {
              const done = stepDone(row, s.n);
              const isCur = cur?.n === s.n;
              return (
                <div key={s.n} className="flex items-center">
                  <button onClick={() => openStep(s.n)} aria-label={`Step ${i + 1}: ${s.label}`} className="flex flex-col items-center gap-1 w-[68px]">
                    <span className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold border-2 ${done ? 'bg-pine border-pine text-white' : isCur ? 'bg-white border-pine text-pine' : 'bg-white border-line text-muted'}`}>
                      {done ? <svg viewBox="0 0 24 24" className="w-5 h-5"><path d="M5 12.5 L10 17.5 L19 7" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg> : i + 1}
                    </span>
                    <span className={`text-[10px] leading-tight text-center ${isCur ? 'font-bold text-ink' : 'text-muted'}`}>{s.short}</span>
                  </button>
                  {i < STEPS.length - 1 && <span className={`h-0.5 w-3 -mt-5 ${done ? 'bg-pine' : 'bg-line'}`} />}
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* All steps (tap to fill in) */}
      <Card className="!p-0 overflow-hidden">
        {STEPS.map((s, idx) => {
          const done = stepDone(row, s.n);
          const isOpen = open === s.n;
          const line = stepLine(row, s.n, permits);
          return (
            <div key={s.n} className="border-b border-line last:border-0">
              <div className="w-full flex items-center gap-3 min-h-[60px] px-4 py-2">
                <button onClick={() => openStep(s.n)} className="flex-1 min-w-0 flex items-center gap-3 text-left min-h-[44px]">
                  <span className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-sm font-bold border-2 ${done ? 'bg-pine border-pine text-white' : 'bg-white border-line text-muted'}`}>{done ? '✓' : idx + 1}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-semibold">{s.label}</span>
                    <span className="block text-xs text-muted truncate normal-case">
                      {line.date ? <b className="text-ink">{line.date}</b> : null}{line.date && line.text ? ' · ' : ''}{line.text || (line.date ? '' : 'Nothing entered yet')}
                    </span>
                  </span>
                </button>
                {isLocked(s.n) ? (
                  isAdmin && !row.completed
                    ? <button onClick={() => unlock(s.n)} className="min-h-[44px] px-2 text-[13px] font-semibold text-rose">Unlock</button>
                    : <span className="flex items-center gap-1 text-[13px] font-semibold text-muted"><Icon name="lock" className="w-4 h-4" />Saved</span>
                ) : (
                  <button onClick={() => openStep(s.n)} className="min-h-[44px] px-2 text-[13px] font-semibold text-pine">{isOpen ? 'Close' : 'Edit'}</button>
                )}
              </div>
              {isOpen && (
                <div className="px-4 pb-4 space-y-3 bg-canvas/60">
                  <StepForm n={s.n} d={draft} set={set} qcPhotos={files.filter((x) => x.step === 3)} qcUploading={qcUploading} onQcPick={onQcPick} onDownload={downloadFile} paidBy={row.s8_paid_by} />
                  <Button full busy={saving} onClick={() => saveStep(s.n)}>Save</Button>
                </div>
              )}
            </div>
          );
        })}
      </Card>

      {/* Invoice details */}
      <Card>
        <div className="flex items-center justify-between">
          <div className="font-bold">Invoice details</div>
          {!head && isLocked(0) ? (isAdmin && !row.completed ? <button onClick={() => unlock(0)} className="min-h-[44px] text-[13px] font-semibold text-rose">Unlock</button> : <span className="flex items-center gap-1 text-[13px] font-semibold text-muted"><Icon name="lock" className="w-4 h-4" />Saved</span>) : !head && <button onClick={() => setHead({ supplier_name: row.supplier_name || '', invoice_number: row.invoice_number || '', invoice_date: row.invoice_date || '', invoice_items: row.invoice_items || '' })} className="min-h-[44px] text-[13px] font-semibold text-pine">Edit</button>}
        </div>
        {head ? (
          <div className="space-y-3 mt-2">
            <Field label="Supplier">
              <input list="sup2" value={head.supplier_name} onChange={(e) => setHead({ ...head, supplier_name: e.target.value })} className={inputCls} autoComplete="off" />
              <datalist id="sup2">{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
            </Field>
            <Field label="Invoice number"><input value={head.invoice_number} onChange={(e) => setHead({ ...head, invoice_number: e.target.value })} className={inputCls} /></Field>
            <DateField label="Invoice date" v={head.invoice_date} set={(v) => setHead({ ...head, invoice_date: v })} />
            <Field label="Invoice items"><textarea rows={3} value={head.invoice_items} onChange={(e) => setHead({ ...head, invoice_items: e.target.value })} className={`${inputCls} py-2`} /></Field>
            <div className="flex gap-2"><Button busy={saving} onClick={saveHead} className="flex-1">Save</Button><Button variant="secondary" onClick={() => setHead(null)}>Cancel</Button></div>
          </div>
        ) : (
          <dl className="text-sm mt-1 normal-case space-y-1">
            <div className="flex justify-between gap-3"><dt className="text-muted">Supplier</dt><dd className="font-medium text-right">{row.supplier_name || '—'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Invoice number</dt><dd className="font-medium text-right">{row.invoice_number || '—'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Invoice date</dt><dd className="font-medium text-right">{row.invoice_date ? fmtDate(row.invoice_date) : '—'}</dd></div>
            {row.invoice_items && <div><dt className="text-muted">Items</dt><dd className="font-medium whitespace-pre-wrap">{row.invoice_items}</dd></div>}
          </dl>
        )}

        <div className="mt-4 pt-3 border-t border-line">
          <div className="text-sm font-bold mb-2">Invoice files</div>
          {!row.completed && (<>
            <input ref={fileRef} type="file" multiple accept="image/*,application/pdf,.zip,.doc,.docx,.xls,.xlsx" className="hidden" onChange={onPick} />
            <button onClick={() => fileRef.current?.click()} disabled={uploading}
              className="w-full min-h-[48px] border-[1.5px] border-dashed border-ink/30 rounded-xl flex items-center justify-center gap-2 text-[15px] font-semibold text-pine disabled:opacity-50">
              <Icon name="file" className="w-[22px] h-[22px]" />{uploading ? 'Uploading…' : 'Add PDF, photo or zip'}
            </button>
          </>)}
          {files.filter((x) => x.step !== 3).length === 0 && <p className="text-xs text-muted mt-2 normal-case">No files yet. Photos are made smaller automatically.</p>}
          {files.filter((x) => x.step !== 3).map((f) => (
            <div key={f.id} className="flex items-center gap-2 min-h-[52px] border-b border-line last:border-0">
              <div className="flex-1 min-w-0">
                <span className="block text-sm font-medium truncate normal-case">{f.name}</span>
                <span className="block text-xs text-muted">{fmtSize(f.size_bytes || 0)} · {fmtDate(String(f.created_at).slice(0, 10))}</span>
                {links[f.path]?.view && <a href={links[f.path].view} className="sr-only">Direct link to {f.name}</a>}
              </div>
              <button onClick={() => downloadFile(f)} disabled={busyFile === f.id} className="min-h-[44px] px-3 inline-flex items-center text-[13px] font-semibold text-pine">{busyFile === f.id ? 'Preparing…' : 'Download'}</button>
              {(isAdmin || !row.completed) && <button aria-label={`Delete ${f.name}`} onClick={async () => { try { await deleteFile(f); await load(); } catch (e) { toast.error(e); } }} className="w-11 h-11 flex items-center justify-center">
                <Icon name="cross" className="w-5 h-5" />
              </button>}
            </div>
          ))}
        </div>
      </Card>

      {row.completed ? (
        <Highlight tone="pine">Container complete{row.completed_at ? ` on ${fmtDate(String(row.completed_at).slice(0, 10))}` : ''}. Everything is locked.</Highlight>
      ) : row.s11_done && (
        <Button full onClick={() => setCompleteOpen(true)}>Container complete</Button>
      )}
      {row.completed && isAdmin && <Button variant="secondary" full busy={saving} onClick={() => setComplete(false)}>Reopen</Button>}
      {isAdmin && <Button variant="danger" full onClick={() => setDelOpen(true)}>Delete this container</Button>}
      <ConfirmDialog open={completeOpen} busy={saving} title="Mark this container complete?" message="Every step will be locked and reminders stop. Only the admin can reopen it."
        confirmLabel="Complete" onConfirm={() => setComplete(true)} onCancel={() => setCompleteOpen(false)} />
      <ConfirmDialog open={delOpen} danger busy={saving} title="Delete this container?" message="The container and all its files will be removed. This cannot be undone."
        confirmLabel="Delete" onConfirm={removeShipment} onCancel={() => setDelOpen(false)} />
    </Shell>
  );
}
