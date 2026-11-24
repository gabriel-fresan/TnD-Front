import { api, apiRaw, ApiError, useSession } from './remote';
import { getLocalBlob } from './blobs';
import type { Attachment, ID } from './types';

/** Arquivos (anexos de chat, músicas): vão para /media com o id que o app já usa; ficam guardados e são reenviados se faltar rede. */
export async function uploadMedia(id: ID, data: Blob, meta?: { name: string; mime?: string; tableId?: ID }): Promise<void> {
  const s = useSession.getState();
  if (s.uploaded.includes(id)) return;
  const fd = new FormData();
  fd.append('file', data, meta?.name ?? id); fd.append('id', id); if (meta?.name) fd.append('name', meta.name); if (meta?.tableId) fd.append('tableId', meta.tableId);
  let res: Response;
  try { res = await apiRaw('/media', { method: 'POST', body: fd }); }
  catch (e) { queue(id, meta); throw e; }
  if (res.ok || res.status === 409) {   // 409: o id já é de outro envio (mesmo arquivo reenviado de outro aparelho)
    const cur = useSession.getState();
    cur.set({ uploaded: [...cur.uploaded.filter((x) => x !== id), id].slice(-500), pendingUploads: cur.pendingUploads.filter((p) => p.id !== id) });
    return;
  }
  if (res.status >= 500 || res.status === 401) { queue(id, meta); throw new ApiError(res.status, 'server_error', 'Falha temporária ao enviar o arquivo.'); }
  const j = await res.json().catch(() => ({})) as { error?: { code?: string; message?: string } };
  // recusado de vez (grande demais, tipo não aceito): não adianta tentar de novo
  const cur = useSession.getState(); cur.set({ pendingUploads: cur.pendingUploads.filter((p) => p.id !== id) });
  throw new ApiError(res.status, j.error?.code ?? 'upload_rejected', j.error?.message ?? 'O servidor não aceitou o arquivo.');
}
function queue(id: ID, meta?: { name: string; mime?: string; tableId?: ID }) {
  const s = useSession.getState(); if (s.pendingUploads.some((p) => p.id === id)) return;
  s.set({ pendingUploads: [...s.pendingUploads, { id, name: meta?.name ?? id, mime: meta?.mime ?? '', ...(meta?.tableId ? { tableId: meta.tableId } : {}) }] });
}
/** Tenta de novo os arquivos que ficaram para trás. */
export async function flushUploads() {
  for (const p of [...useSession.getState().pendingUploads]) {
    const blob = await getLocalBlob(p.id); if (!blob) { const s = useSession.getState(); s.set({ pendingUploads: s.pendingUploads.filter((x) => x.id !== p.id) }); continue; }
    try { await uploadMedia(p.id, blob, { name: p.name, mime: p.mime, tableId: p.tableId }); } catch { break; }
  }
}
/** Baixa o arquivo (com o token). Sem permissão ou inexistente: undefined. */
export async function downloadMedia(id: ID): Promise<Blob | undefined> {
  const r = await apiRaw(`/media/${encodeURIComponent(id)}`);
  return r.ok ? r.blob() : undefined;
}
/** Endereço de curta duração que serve para <img>, <audio> e abrir no navegador (que não mandam o token). */
export async function mediaUrl(id: ID): Promise<string | null> {
  try {
    const j = await api<{ url: string }>(`/media/${encodeURIComponent(id)}/url`, { method: 'POST', body: {} });
    const { remoteBase } = await import('./remote'); const base = remoteBase();
    return base ? `${base}${j.url}` : null;
  } catch { return null; }
}
/** Antes de enviar uma mensagem: garante que cada anexo já está no servidor. Falso = ainda não dá (a mensagem espera na fila). */
export async function prepareAttachments(list: Attachment[]): Promise<boolean> {
  for (const a of list) {
    if (useSession.getState().uploaded.includes(a.id)) continue;
    let blob = await getLocalBlob(a.id);
    if (!blob && a.uri) { try { blob = await (await fetch(a.uri)).blob(); } catch { /* arquivo sumiu */ } }   // celular: o arquivo está no caminho local
    if (!blob) continue;   // não há o que enviar (já veio do servidor ou sumiu): a mensagem segue
    try { await uploadMedia(a.id, blob, { name: a.name, mime: a.mime }); }
    catch (e) { if (e instanceof ApiError && e.status !== 0 && e.status < 500 && e.status !== 401) continue; return false; }   // recusado: a mensagem vai sem o arquivo
  }
  return true;
}
