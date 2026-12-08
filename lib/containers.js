// Container Tracker: the 11 steps, and the rules that decide what shows up in "Needs attention".
// Plain dates are kept as "YYYY-MM-DD" text, so there are no time-zone surprises.

// "n" is the step's permanent ID (database columns are s<n>_...). The ORDER of this list is the order shown,
// so "Permit" (id 12) sits between the deposit and the B/L. Show the position (index + 1) to people, never the id.
export const STEPS = [
  { n: 1, label: 'Initial deposit', short: 'Deposit' },
  { n: 12, label: 'Permit', short: 'Permit' },
  { n: 2, label: 'B/L number', short: 'B/L' },
  { n: 3, label: 'QC', short: 'QC' },
  { n: 4, label: 'D&D free time', short: 'D&D' },
  { n: 5, label: 'Final payment', short: 'Final pay' },
  { n: 6, label: 'Receive documents', short: 'Documents' },
  { n: 7, label: 'Docs to Freight Forwarder + port charges', short: 'FF & port' },
  { n: 8, label: 'Customs tax', short: 'Customs' },
  { n: 9, label: 'Inbound + labour fee', short: 'Inbound' },
  { n: 10, label: 'File', short: 'File' },
  { n: 11, label: 'Payment to Freight Forwarder', short: 'Pay FF' },
];
export const stepPos = (n) => STEPS.findIndex((s) => s.n === n) + 1;

// Which database columns belong to which step (a Save on a step only writes these).
export const STEP_COLS = {
  1: ['s1_done', 's1_amount', 's1_currency', 's1_date'],
  2: ['s2_done', 'bl_number', 'shipping_line'],
  3: ['s3_done', 'container_no', 'seal_no', 's3_container_ok', 's3_seal_ok', 's3_no_photo'],
  4: ['s4_done', 'free_days_port', 'free_days_outside'],   // the ETA itself is edited in the ETA card, so it never locks
  5: ['s5_done', 's5_amount', 's5_currency', 's5_date'],
  6: ['s6_done', 's6_type', 's6_date'],
  7: ['s7_done', 's7_docs_date', 's7_port_amount', 's7_port_currency', 's7_port_paid_date'],
  8: ['s8_done', 's8_date', 's8_paid_by'],
  9: ['s9_done', 's9_inbound_date', 's9_labour_fee'],
  10: ['s10_done', 's10_physical', 's10_drive'],
  11: ['s11_done', 's11_amount', 's11_currency', 's11_date'],
  12: ['s12_done', 'permit_needed'],
};

export const NUMBER_COLS = ['s1_amount', 's5_amount', 's7_port_amount', 's9_labour_fee', 's11_amount', 'free_days_port', 'free_days_outside'];
export const DATE_COLS = ['s1_date', 's5_date', 's6_date', 's7_docs_date', 's7_port_paid_date', 's8_date', 's9_inbound_date', 's11_date', 'eta'];

// What to select from the database for the list / Home page (everything the rules below need).
export const LIST_COLS =
  'id, completed, supplier_name, invoice_number, invoice_date, bl_number, shipping_line, eta, eta_checked_on, free_days_port, created_at, ' +
  's1_done, s2_done, s3_done, s4_done, s5_done, s6_done, s7_done, s8_done, s9_done, s10_done, s11_done, s12_done';

// Local calendar date as "YYYY-MM-DD" (not UTC, so Sabah mornings aren't a day behind).
export function todayISO(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function daysBetween(fromISO, toISO) {
  return Math.round((Date.parse(`${toISO}T00:00:00`) - Date.parse(`${fromISO}T00:00:00`)) / 86400000);
}
const plural = (n, w) => `${n} ${w}${Math.abs(n) === 1 ? '' : 's'}`;

export const fmtDate = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};
export const fmtMoney = (n, cur) => (n === null || n === undefined || n === '' ? '' : `${cur || ''} ${Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}`.trim());

// Which year folder a shipment sits in: the INVOICE year (not the upload year). No invoice date yet = the year it was added.
export const shipmentYear = (r) => Number(String(r.invoice_date || r.created_at).slice(0, 4));

export const stepDone = (row, n) => !!row[`s${n}_done`];
// The step you are "on": the first one not ticked. Steps can be done in any order, this is only a pointer.
export const currentStep = (row) => STEPS.find((s) => !stepDone(row, s.n)) || null;
export const doneCount = (row) => STEPS.filter((s) => stepDone(row, s.n)).length;

// Details you can leave blank when saving, but Wheels keeps reminding you about.
export function missingInfo(row) {
  const m = [];
  if (!row.supplier_name) m.push('supplier');
  if (!row.invoice_number) m.push('invoice number');
  if (!row.invoice_date) m.push('invoice date');
  return m;
}

// The reasons a shipment appears in "Needs attention" on Home (decided with you):
//  1. final payment (step 5) not done and ETA within 14 days
//  2. free days at port running out (counted from the ETA, as the arrival day), until step 9 is done
//  3. ETA not checked on the shipping line site for 14 days (while the B/L is known, until documents are received)
export const ETA_WARN_DAYS = 14;
export const FREE_DAYS_WARN = 3;
export const CHECK_EVERY_DAYS = 14;

export function attention(row, today = todayISO()) {
  const out = [];
  if (row.s11_done || row.completed) return out;
  const toEta = row.eta ? daysBetween(today, row.eta) : null;

  if (!row.s5_done && toEta !== null && toEta <= ETA_WARN_DAYS) {
    out.push({
      key: 'final', tone: 'rose', badge: 'Pay final',
      text: toEta >= 0 ? `Final payment not done · ETA in ${plural(toEta, 'day')}` : `Final payment not done · ETA passed ${plural(-toEta, 'day')} ago`,
    });
  }
  if (toEta !== null && row.free_days_port !== null && row.free_days_port !== undefined && !row.s9_done) {
    const left = toEta + Number(row.free_days_port);
    if (left <= FREE_DAYS_WARN) {
      out.push({
        key: 'free', tone: 'amber', badge: left >= 0 ? `${plural(left, 'day')} left` : 'Demurrage over',
        text: left >= 0 ? `Demurrage free time: ${plural(left, 'day')} left` : `Demurrage free time ended ${plural(-left, 'day')} ago`,
      });
    }
  }
  if (row.bl_number && !row.s6_done) {
    const last = row.eta_checked_on || String(row.created_at).slice(0, 10);
    const since = daysBetween(last, today);
    if (since >= CHECK_EVERY_DAYS) {
      out.push({ key: 'check', tone: 'sky', badge: 'Check ETA', text: `ETA last checked ${plural(since, 'day')} ago` });
    }
  }
  return out;
}

export function summarize(rows, today = todayISO()) {
  const open = rows.filter((r) => !r.completed);
  const arriving = open.filter((r) => {
    if (!r.eta || r.s9_done) return false;
    const d = daysBetween(today, r.eta);
    return d >= 0 && d <= ETA_WARN_DAYS;
  });
  const needs = open.filter((r) => attention(r, today).length > 0);
  return { open: open.length, arriving: arriving.length, needs: needs.length, needsRows: needs };
}

// One-line summary of a step, shown in the "All steps" list.
export function stepSummary(r, n) {
  const bits = [];
  const add = (v) => { if (v) bits.push(v); };
  if (n === 1) { add(fmtMoney(r.s1_amount, r.s1_currency)); add(r.s1_date && `paid ${fmtDate(r.s1_date)}`); }
  if (n === 2) { add(r.bl_number); add(r.shipping_line); }
  if (n === 3) { add(r.container_no && `Container ${r.container_no}`); add(r.seal_no && `Seal ${r.seal_no}`); add(r.s3_container_ok && 'container verified'); add(r.s3_seal_ok && 'seal verified'); }
  if (n === 4) { add(r.eta && `ETA ${fmtDate(r.eta)}`); add(r.free_days_port != null && `${r.free_days_port} days at port`); add(r.free_days_outside != null && `Detention ${r.free_days_outside} days`); add(r.permit_needed ? 'permit needed' : 'no permit'); }
  if (n === 5) { add(fmtMoney(r.s5_amount, r.s5_currency)); add(r.s5_date && `paid ${fmtDate(r.s5_date)}`); }
  if (n === 6) { add(r.s6_type === 'physical' ? 'Physical documents' : r.s6_type === 'surrendered' ? 'Surrendered B/L' : ''); add(r.s6_date && fmtDate(r.s6_date)); }
  if (n === 7) { add(r.s7_docs_date && `docs given ${fmtDate(r.s7_docs_date)}`); add(fmtMoney(r.s7_port_amount, r.s7_port_currency)); add(r.s7_port_paid_date && `paid ${fmtDate(r.s7_port_paid_date)}`); }
  if (n === 8) { add(r.s8_date && `K1 chit paid ${fmtDate(r.s8_date)}`); }
  if (n === 9) { add(r.s9_inbound_date && `in warehouse ${fmtDate(r.s9_inbound_date)}`); add(fmtMoney(r.s9_labour_fee, 'MYR')); }
  if (n === 10) { add(r.s10_physical && 'physical filed'); add(r.s10_drive && 'Drive filed'); }
  if (n === 11) { add(fmtMoney(r.s11_amount, r.s11_currency)); add(r.s11_date && `paid ${fmtDate(r.s11_date)}`); }
  return bits.length ? bits.join(' · ') : 'Nothing entered yet';
}

// One tidy line per step: the DATE first (shown bold by the page), then the details.
export function stepLine(r, n, permits = []) {
  const cur = (a, c) => fmtMoney(a, c);
  const parts = (...x) => x.filter(Boolean).join(' · ');
  let date = '';
  let text = '';
  if (n === 1) { date = r.s1_date; text = cur(r.s1_amount, r.s1_currency); }
  if (n === 2) { text = parts(r.bl_number, r.shipping_line); }
  if (n === 3) { text = parts(r.s3_no_photo && 'trusted supplier, no photo', r.container_no && `Container ${r.container_no}${r.s3_container_ok ? ' ✓' : ''}`, r.seal_no && `Seal ${r.seal_no}${r.s3_seal_ok ? ' ✓' : ''}`); }
  if (n === 4) { date = r.eta; text = parts(r.free_days_port != null && `Demurrage ${r.free_days_port} days`, r.free_days_outside != null && `Detention ${r.free_days_outside} days`); }
  if (n === 12) {
    if (r.permit_needed) text = permits.map((p) => [p.agency, p.permit_no && `#${p.permit_no}`, p.expiry_date && `exp ${fmtDate(p.expiry_date)}`].filter(Boolean).join(' ')).filter(Boolean).join(' | ') || 'Permit needed';
    else if (r.s12_done) text = 'No permit needed';
  }
  if (n === 5) { date = r.s5_date; text = cur(r.s5_amount, r.s5_currency); }
  if (n === 6) { date = r.s6_date; text = r.s6_type === 'physical' ? 'Physical documents' : r.s6_type === 'surrendered' ? 'Surrendered B/L' : ''; }
  if (n === 7) { date = r.s7_docs_date; text = parts('docs to forwarder', r.s7_port_amount != null && `port charges ${cur(r.s7_port_amount, r.s7_port_currency)}`, r.s7_port_paid_date && `paid ${fmtDate(r.s7_port_paid_date)}`); if (!r.s7_docs_date && !r.s7_port_amount && !r.s7_port_paid_date) text = ''; }
  if (n === 8) { date = r.s8_date; text = parts(r.s8_date && 'K1 chit paid', r.s8_paid_by === 'forwarder' ? 'paid by Forwarder' : r.s8_paid_by === 'us' ? 'paid by us' : ''); }
  if (n === 9) { date = r.s9_inbound_date; text = parts('into warehouse', r.s9_labour_fee != null && `labour ${cur(r.s9_labour_fee, 'MYR')}`); if (!r.s9_inbound_date && r.s9_labour_fee == null) text = ''; }
  if (n === 10) { text = parts(r.s10_physical && 'physical filed', r.s10_drive && 'Drive filed'); }
  if (n === 11) { date = r.s11_date; text = cur(r.s11_amount, r.s11_currency); }
  return { date: date ? fmtDate(date) : '', text };
}

// A step is "complete" when EVERY piece of information in it is filled in and its done box is ticked.
// Only then does it lock after Save (the admin can unlock it). Anything less stays editable.
// ctx = { permits: [...], qcPhotos: [...] }
const has = (v) => v !== null && v !== undefined && String(v).trim() !== '';
export function isStepComplete(r, n, ctx = {}) {
  const permits = ctx.permits || [];
  const photos = ctx.qcPhotos || [];
  switch (n) {
    case 0: return has(r.supplier_name) && has(r.invoice_number) && has(r.invoice_date);
    case 1: return !!r.s1_done && has(r.s1_amount) && has(r.s1_date);
    case 12: return !!r.s12_done && (!r.permit_needed || (permits.length > 0 && permits.every((p) => has(p.agency) && has(p.permit_no) && has(p.expiry_date))));
    case 2: return !!r.s2_done && has(r.bl_number) && has(r.shipping_line);
    case 3: return !!r.s3_done && (!!r.s3_no_photo || (has(r.container_no) && has(r.seal_no) && !!r.s3_container_ok && !!r.s3_seal_ok && photos.length > 0));
    case 4: return !!r.s4_done && has(r.free_days_port) && has(r.free_days_outside);
    case 5: return !!r.s5_done && has(r.s5_amount) && has(r.s5_date);
    case 6: return !!r.s6_done && has(r.s6_type) && has(r.s6_date);
    case 7: return !!r.s7_done && has(r.s7_docs_date) && has(r.s7_port_amount) && has(r.s7_port_paid_date);
    case 8: return !!r.s8_done && has(r.s8_date) && has(r.s8_paid_by);
    case 9: return !!r.s9_done && has(r.s9_inbound_date) && has(r.s9_labour_fee);
    case 10: return !!r.s10_done && !!r.s10_physical && !!r.s10_drive;
    case 11: return !!r.s11_done && has(r.s11_amount) && has(r.s11_date);
    default: return false;
  }
}
