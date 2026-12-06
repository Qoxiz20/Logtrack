import { supabase } from '@/lib/supabaseClient';
import { compressIfImage } from '@/lib/imageCompress';

export const BUCKET = 'containers';
export const MAX_FILE_MB = 25;

const safeName = (n) => n.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80);

// Uploads files (photos are made smaller first) and records them against a shipment.
// Returns { ok: number, failed: string[] }.
export async function uploadFiles(shipmentId, fileList, userId) {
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
        shipment_id: shipmentId, path, name: file.name, size_bytes: file.size, mime: file.type || null, uploaded_by: userId || null,
      });
      if (rowErr) { await supabase.storage.from(BUCKET).remove([path]); throw rowErr; }
      ok += 1;
    } catch (e) {
      failed.push(`${original.name}`);
    }
  }
  return { ok, failed };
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
