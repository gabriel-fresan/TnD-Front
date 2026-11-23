import { Fragment, useEffect, useRef, useState } from 'react';
import { Alert, Box, Dialog, IconButton, InputBase, Paper, Tooltip, Typography } from '@mui/material';
import Send from '@mui/icons-material/Send';
import AttachFile from '@mui/icons-material/AttachFile';
import InsertDriveFile from '@mui/icons-material/InsertDriveFileOutlined';
import Download from '@mui/icons-material/Download';
import Close from '@mui/icons-material/Close';
import BrokenImage from '@mui/icons-material/BrokenImageOutlined';
import { Attachment, dayLabel, putBlob, sameDay, useApp, userName } from '@td/core';
import { fmtSize, useBlobUrl } from '../blobs';
import { useM3 } from '../theme';
import { UserAvatar } from './ui';
import { EmojiPicker, EmojiText } from './Emoji';

const time = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const MAX_BYTES = 25 * 1024 * 1024;
const newId = () => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));

/** Um anexo dentro da mensagem: imagem (abre ampliada), vídeo, áudio ou cartão de arquivo para baixar. */
function AttachmentView({ a }: { a: Attachment }) {
  const { c } = useM3();
  const { url, state } = useBlobUrl(a.id);
  const [zoom, setZoom] = useState(false);
  const kind = a.mime.startsWith('image/') ? 'image' : a.mime.startsWith('video/') ? 'video' : a.mime.startsWith('audio/') ? 'audio' : 'file';
  if (state === 'missing') return <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, borderRadius: 2, bgcolor: 'action.hover' }}><BrokenImage fontSize="small" /><Box><Typography variant="caption" noWrap display="block" sx={{ maxWidth: 220 }}>{a.name}</Typography><Typography variant="caption" color="text.secondary">Arquivo indisponível neste dispositivo ({fmtSize(a.size)})</Typography></Box></Box>;
  if (state === 'loading') return <Box sx={{ width: kind === 'file' ? 220 : Math.min(280, a.w ?? 280), aspectRatio: kind === 'image' && a.w && a.h ? `${a.w} / ${a.h}` : '16 / 9', maxHeight: 280, borderRadius: 2, bgcolor: 'action.hover' }} aria-label={`carregando ${a.name}`} />;
  if (kind === 'image') return <>
    <Box component="img" src={url} alt={a.name} onClick={() => setZoom(true)} sx={{ display: 'block', width: a.w ? Math.min(a.w, 320) : 320, maxWidth: '100%', height: 'auto', maxHeight: 320, objectFit: 'cover', ...(a.w && a.h ? { aspectRatio: `${a.w} / ${a.h}` } : {}), borderRadius: 2, cursor: 'zoom-in' }} />
    <Dialog open={zoom} onClose={() => setZoom(false)} maxWidth={false} slotProps={{ paper: { sx: { bgcolor: 'transparent', boxShadow: 'none', position: 'relative' } } }}>
      <Box component="img" src={url} alt={a.name} sx={{ display: 'block', maxWidth: '92vw', maxHeight: '88vh', borderRadius: 2 }} />
      <Box sx={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 0.5 }}>
        <Tooltip title="Baixar"><IconButton component="a" href={url} download={a.name} aria-label="baixar imagem" sx={{ bgcolor: 'rgba(0,0,0,.55)', color: '#fff' }}><Download /></IconButton></Tooltip>
        <IconButton aria-label="fechar" onClick={() => setZoom(false)} sx={{ bgcolor: 'rgba(0,0,0,.55)', color: '#fff' }}><Close /></IconButton>
      </Box>
    </Dialog>
  </>;
  if (kind === 'video') return <Box component="video" src={url} controls preload="metadata" aria-label={a.name} sx={{ display: 'block', width: 340, maxWidth: '100%', height: 'auto', maxHeight: 320, borderRadius: 2, bgcolor: '#000' }} />;
  if (kind === 'audio') return <Box><Typography variant="caption" noWrap display="block" sx={{ maxWidth: 260 }}>{a.name}</Typography><Box component="audio" src={url} controls preload="metadata" sx={{ display: 'block', width: 260, maxWidth: '100%' }} /></Box>;
  return (
    <Box component="a" href={url} download={a.name} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1, pr: 1.5, borderRadius: 2, bgcolor: c.surfaceContainerHighest, color: 'inherit', textDecoration: 'none', minWidth: 200, '&:hover': { filter: 'brightness(1.08)' } }}>
      <InsertDriveFile /><Box sx={{ minWidth: 0, flex: 1 }}><Typography variant="body2" noWrap sx={{ maxWidth: 220 }}>{a.name}</Typography><Typography variant="caption" color="text.secondary">{fmtSize(a.size)}</Typography></Box><Download fontSize="small" />
    </Box>
  );
}

/** Miniatura de um anexo ainda não enviado (com botão para tirar). */
function PendingChip({ a, preview, onRemove }: { a: Attachment; preview?: string; onRemove: () => void }) {
  const { c } = useM3();
  return (
    <Box sx={{ position: 'relative', width: 72, height: 72, borderRadius: 2, overflow: 'hidden', bgcolor: c.surfaceContainerHighest, flexShrink: 0, display: 'grid', placeItems: 'center' }} title={`${a.name} · ${fmtSize(a.size)}`}>
      {preview ? <Box component="img" src={preview} alt={a.name} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Box sx={{ textAlign: 'center', px: 0.5 }}><InsertDriveFile fontSize="small" /><Typography variant="caption" noWrap display="block" sx={{ fontSize: 10, maxWidth: 66 }}>{a.name}</Typography></Box>}
      <IconButton size="small" aria-label={`remover ${a.name}`} onClick={onRemove} sx={{ position: 'absolute', top: 0, right: 0, p: 0.25, bgcolor: 'rgba(0,0,0,.6)', color: '#fff', '&:hover': { bgcolor: 'rgba(0,0,0,.8)' } }}><Close sx={{ fontSize: 14 }} /></IconButton>
    </Box>
  );
}

export function ChatThread({ conversationId, height = 'calc(100vh - 340px)', canSend = true, tableId = null }: { conversationId: string; height?: number | string; canSend?: boolean; tableId?: string | null }) {
  const { c } = useM3();
  const messages = useApp((s) => s.messages), meId = useApp((s) => s.meId), users = useApp((s) => s.users), send = useApp((s) => s.sendMessage);
  const [text, setText] = useState('');
  const [pending, setPending] = useState<{ a: Attachment; preview?: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const list = messages.filter((m) => m.conversationId === conversationId);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'end' }); }, [list.length]);
  useEffect(() => () => pending.forEach((p) => p.preview && URL.revokeObjectURL(p.preview)), []);   // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = async (files: File[]) => {
    if (!canSend || !files.length) return;
    setError(null);
    for (const f of files) {
      if (f.size > MAX_BYTES) { setError(`“${f.name}” passa de ${fmtSize(MAX_BYTES)}.`); continue; }
      try {
        const id = newId(), mime = f.type || 'application/octet-stream';
        await putBlob(id, f, { name: f.name, mime });
        let w: number | undefined, h: number | undefined, preview: string | undefined;
        if (mime.startsWith('image/')) { preview = URL.createObjectURL(f); try { const bm = await createImageBitmap(f); w = bm.width; h = bm.height; bm.close(); } catch { /* formato sem decodificação: segue sem medidas */ } }
        setPending((p) => [...p, { a: { id, name: f.name || 'arquivo', mime, size: f.size, ...(w ? { w, h } : {}) }, preview }]);
      } catch { setError(`Não foi possível guardar “${f.name}” neste dispositivo.`); }
    }
  };
  const remove = (id: string) => setPending((p) => { const x = p.find((q) => q.a.id === id); if (x?.preview) URL.revokeObjectURL(x.preview); return p.filter((q) => q.a.id !== id); });
  const submit = () => {
    if (!text.trim() && !pending.length) return;
    send(conversationId, text, pending.map((p) => p.a));
    pending.forEach((p) => p.preview && URL.revokeObjectURL(p.preview));
    setText(''); setPending([]); setError(null);
  };
  const onDrop = (e: React.DragEvent) => { e.preventDefault(); setOver(false); void addFiles([...e.dataTransfer.files]); };
  return (
    <Paper elevation={0} onDragOver={(e) => { if (canSend && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (e.currentTarget === e.target) setOver(false); }} onDrop={onDrop}
      sx={{ position: 'relative', display: 'flex', flexDirection: 'column', height, minHeight: 320, borderRadius: 0, overflow: 'hidden', '&.MuiPaper-elevation0': { border: 'none' }, bgcolor: 'transparent' }}>
      {over && <Box sx={{ position: 'absolute', inset: 8, zIndex: 5, display: 'grid', placeItems: 'center', borderRadius: 3, border: `2px dashed ${c.primary}`, bgcolor: 'rgba(0,0,0,.35)', pointerEvents: 'none' }}><Typography variant="h6">Solte para anexar</Typography></Box>}
      <Box sx={{ flex: 1, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        {list.length === 0 && <Typography color="text.secondary" sx={{ m: 'auto' }}>Diga olá 👋</Typography>}
        {list.map((m, i) => {
          const prev = list[i - 1]; const newDay = !prev || !sameDay(prev.at, m.at);
          const mine = m.authorId === meId; const first = newDay || prev.authorId !== m.authorId || m.at - prev.at > 10 * 60000;   // agrupa por autor, dia e intervalo
          return (
            <Fragment key={m.id}>
            {newDay && <Box role="separator" aria-label={dayLabel(m.at)} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, my: 1.5, color: 'text.secondary', '&::before, &::after': { content: '""', flex: 1, height: '1px', bgcolor: c.outlineVariant } }}><Typography variant="caption" sx={{ fontWeight: 500 }}>{dayLabel(m.at)}</Typography></Box>}
            <Box sx={{ display: 'flex', gap: 1, alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '78%', mt: first ? 1.5 : 0, flexDirection: mine ? 'row-reverse' : 'row' }}>
              {!mine && <Box sx={{ width: 28, alignSelf: 'flex-end' }}>{first ? <UserAvatar id={m.authorId} size={28} /> : null}</Box>}
              <Box sx={{ px: 1.75, py: 1, minWidth: 0, width: 'fit-content', maxWidth: '100%', bgcolor: mine ? c.primaryContainer : c.surfaceContainerHigh, color: mine ? c.onPrimaryContainer : c.onSurface, borderRadius: mine ? '20px 20px 6px 20px' : '20px 20px 20px 6px' }}>
                {!mine && first && <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>{userName(users, m.authorId)}</Typography>}
                {m.attachments?.length ? <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, mb: m.text ? 0.75 : 0, alignItems: mine ? 'flex-end' : 'flex-start' }}>{m.attachments.map((a) => <AttachmentView key={a.id} a={a} />)}</Box> : null}
                {m.text && <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}><EmojiText text={m.text} tableId={tableId} authorId={m.authorId} /></Typography>}
                <Typography variant="caption" sx={{ opacity: 0.6, display: 'block', textAlign: 'right', fontSize: 10 }}>{time(m.at)}{!m.synced ? ' · ⏳' : ''}</Typography>
              </Box>
            </Box>
            </Fragment>
          );
        })}
        <div ref={end} />
      </Box>
      {error && <Alert severity="warning" onClose={() => setError(null)} sx={{ mx: 1.5, py: 0 }}>{error}</Alert>}
      {pending.length > 0 && <Box sx={{ display: 'flex', gap: 1, px: 2, pt: 1, overflowX: 'auto' }}>{pending.map((p) => <PendingChip key={p.a.id} a={p.a} preview={p.preview} onRemove={() => remove(p.a.id)} />)}</Box>}
      <Box sx={{ display: 'flex', alignItems: 'flex-end', m: 1.5, pl: 0.5, pr: 0.5, borderRadius: 3, bgcolor: c.surfaceContainerHigh }}>
        <Tooltip title="Anexar imagens, vídeos ou arquivos (ou arraste/cole aqui)"><span><IconButton aria-label="anexar arquivo" disabled={!canSend} onClick={() => file.current?.click()}><AttachFile /></IconButton></span></Tooltip>
        <input ref={file} type="file" multiple hidden aria-label="escolher arquivos" onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = ''; }} />
        <EmojiPicker tableId={tableId} disabled={!canSend} onPick={(t) => setText((x) => x + t)} />
        <InputBase fullWidth multiline maxRows={6} disabled={!canSend} placeholder={canSend ? 'Mensagem' : 'Seu cargo não pode enviar mensagens aqui'} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
          onPaste={(e) => { const fs = [...e.clipboardData.files]; if (fs.length) { e.preventDefault(); void addFiles(fs); } }} inputProps={{ 'aria-label': 'mensagem' }} sx={{ pl: 0.5, py: 1.25 }} />
        <IconButton aria-label="enviar" color="primary" onClick={submit} disabled={!canSend || (!text.trim() && !pending.length)}><Send /></IconButton>
      </Box>
    </Paper>
  );
}
