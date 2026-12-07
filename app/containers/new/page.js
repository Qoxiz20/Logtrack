'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { hasPower } from '@/lib/access';
import { uploadFiles } from '@/lib/containerFiles';
import { missingInfo } from '@/lib/containers';
import Shell from '@/components/Shell';
import { Icon } from '@/components/Icons';
import { Button, Card, Field, Highlight, inputCls } from '@/components/ui';
import { useToast } from '@/components/Toast';

// Everything here is optional. You can save with only a PDF and fill in the rest later.
export default function NewShipmentPage() {
  const router = useRouter();
  const toast = useToast();
  const fileRef = useRef(null);
  const [allowed, setAllowed] = useState(null);
  const [userId, setUserId] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState({ supplier_name: '', invoice_number: '', invoice_date: '', invoice_items: '' });
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUserId(user?.id || null);
      const ok = hasPower(user, 'wheels_containers');
      setAllowed(ok);
      if (!ok) return;
      const { data } = await supabase.from('container_suppliers').select('name').order('name');
      setSuppliers((data || []).map((s) => s.name));
    })();
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const missing = missingInfo({ supplier_name: form.supplier_name.trim(), invoice_number: form.invoice_number.trim(), invoice_date: form.invoice_date });

  async function save() {
    const supplier = form.supplier_name.trim();
    const hasAnything = supplier || form.invoice_number.trim() || form.invoice_date || form.invoice_items.trim() || files.length;
    if (!hasAnything) { toast.error('Add at least a file or one detail first.'); return; }
    setSaving(true);
    try {
      const { data: row, error } = await supabase.from('container_shipments').insert({
        supplier_name: supplier || null,
        invoice_number: form.invoice_number.trim() || null,
        invoice_date: form.invoice_date || null,
        invoice_items: form.invoice_items.trim() || null,
      }).select('id').single();
      if (error) throw error;

      // Remember a new supplier name for next time (ignore if it already exists).
      if (supplier && !suppliers.some((s) => s.toLowerCase() === supplier.toLowerCase())) {
        await supabase.from('container_suppliers').insert({ name: supplier });
      }

      if (files.length) {
        const res = await uploadFiles(row.id, files, userId);
        if (res.failed.length) toast.error(`Saved, but these files did not upload: ${res.failed.join(', ')}. Add them again on the next page.`);
      }
      router.push(`/containers/${row.id}`);
    } catch (e) {
      toast.error(e);
      setSaving(false);
    }
  }

  if (allowed === false) {
    return (
      <Shell title="Add shipment" back="/containers" backLabel="Container inbound">
        <Highlight tone="sky" icon="lock">You don’t have permission to add shipments. Ask Liau.</Highlight>
      </Shell>
    );
  }

  return (
    <Shell title="Add shipment" subtitle="Fill in what you have. Save any time." back="/containers" backLabel="Container inbound">
      <Card className="space-y-3">
        <Field label="Supplier">
          <input list="supplier-list" value={form.supplier_name} onChange={set('supplier_name')} className={inputCls} placeholder="Pick or type a new one" autoComplete="off" />
          <datalist id="supplier-list">{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        <Field label="Invoice number">
          <input value={form.invoice_number} onChange={set('invoice_number')} className={inputCls} placeholder="Add invoice number" />
        </Field>
        <Field label="Invoice date">
          <input type="date" value={form.invoice_date} onChange={set('invoice_date')} className={inputCls} />
        </Field>
        <Field label="Invoice items (optional)">
          <textarea value={form.invoice_items} onChange={set('invoice_items')} rows={3} className={`${inputCls} py-2`} placeholder="Free text, e.g. what is in the container" />
        </Field>
      </Card>

      <Card>
        <div className="font-bold mb-2">Files</div>
        <input ref={fileRef} type="file" multiple accept="image/*,application/pdf,.zip,.doc,.docx,.xls,.xlsx" className="hidden"
          onChange={(e) => { setFiles([...files, ...Array.from(e.target.files)]); e.target.value = ''; }} />
        <button type="button" onClick={() => fileRef.current?.click()}
          className="w-full min-h-[48px] border-[1.5px] border-dashed border-ink/30 rounded-xl flex items-center justify-center gap-2 text-[15px] font-semibold text-pine">
          <Icon name="file" className="w-[22px] h-[22px]" />Add PDF or photo
        </button>
        {files.map((f, i) => (
          <div key={i} className="flex items-center gap-2 min-h-[44px] border-b border-line last:border-0 text-sm">
            <span className="flex-1 min-w-0 truncate">{f.name}</span>
            <button type="button" aria-label="Remove file" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="w-11 h-11 flex items-center justify-center text-muted">
              <Icon name="cross" className="w-5 h-5" />
            </button>
          </div>
        ))}
        <p className="text-xs text-muted mt-2 normal-case">Photos are made smaller automatically.</p>
      </Card>

      {missing.length > 0 && (
        <Highlight tone="amber">Info not complete: you can still save. Add {missing.join(', ')} when you have {missing.length === 1 ? 'it' : 'them'}.</Highlight>
      )}
      <Button full busy={saving} busyLabel="Saving…" onClick={save}>Save shipment</Button>
    </Shell>
  );
}
