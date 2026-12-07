import { supabase } from '@/lib/supabaseClient';
import { compressIfImage } from '@/lib/imageCompress';

export const BUCKET = 'containers';
export const MAX_FILE_MB = 25;

const safeName = (n) => n.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80);

// Uploads files (photos are made smaller first) and records them against a shipment.
// Returns { ok: number, failed: string[] }.
export async function uploadFiles(shipmentId, fileList, userId, step = null) {
  let ok = 0;
  const failed = [];
  for (const original of Array.from(fileList)) {
    try {
      const file = await compressIfImage(original);
      if (file.size > MAX_FILE_MB * 1024 * 1024) { failed.push(`${original.name} (over ${MAX_FILE_MB} MB)`); continue; }
      const path = `${shipmentId}/${Date.now()}-${safeName(file.name)}`;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined });
      if (upErr) throw upErr;
      const { error: rowErr } = await supabase.from('container_files').insert({
        shipment_id: shipmentId, path, name: file.name, size_bytes: file.size, mime: file.type || null, uploaded_by: userId || null, step,
      });
      if (rowErr) { await supabase.storage.from(BUCKET).remove([path]); throw rowErr; }
      ok += 1;
    } catch (e) {
      failed.push(`${original.name}`);
    }
  }
  return { ok, failed };
}

// Ready-made links (valid 1 hour) for a list of files: { [path]: { view, download } }.
// Real links (not a pop-up opened after a delay) so phones don't block them and a bot can read the page and follow them.
export async function signedLinks(files) {
  const out = {};
  if (!files.length) return out;
  const paths = files.map((f) => f.path);
  const { data: view } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  (view || []).forEach((v) => { if (v.signedUrl) out[v.path] = { view: v.signedUrl }; });
  await Promise.all(files.map(async (f) => {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrl(f.path, 3600, { download: f.name });
    if (data?.signedUrl) out[f.path] = { ...(out[f.path] || {}), download: data.signedUrl };
  }));
  return out;
}

export async function openFile(path) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 120);
  if (error || !data?.signedUrl) throw error || new Error('Could not open the file.');
  window.open(data.signedUrl, '_blank', 'noopener');
}

export async function deleteFile(file) {
  await supabase.storage.from(BUCKET).remove([file.path]);
  const { error } = await supabase.from('container_files').delete().eq('id', file.id);
  if (error) throw error;
}

export const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

// Downloads the file's bytes inside the page (no new tab, so nothing can be blocked or come up blank).
// Returns a Blob, or throws a plain message if the file is empty or missing.
export async function fetchBlob(file) {
  const { data, error } = await supabase.storage.from(BUCKET).download(file.path);
  if (error || !data) throw new Error('Could not download the file. Please try again.');
  if (data.size === 0) throw new Error('This file is empty (0 KB). Please upload it again.');
  const mime = file.mime || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : data.type);
  return new Blob([data], { type: mime });
}

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
