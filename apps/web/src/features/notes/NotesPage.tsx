import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Autocomplete, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputBase, MenuItem, Stack, Switch, TextField, Tooltip, Typography } from '@mui/material';
import PushPin from '@mui/icons-material/PushPin';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import ArrowUp from '@mui/icons-material/ArrowUpward';
import ArrowDown from '@mui/icons-material/ArrowDownward';
import Search from '@mui/icons-material/Search';
import FolderIcon from '@mui/icons-material/FolderOutlined';
import { TABLE_COLORS } from '@td/theme';
import { Note, useApp, usePrefs } from '@td/core';
import { EmptyState, PageHeader } from '../../components/ui';
import { useM3 } from '../../theme';
import { useNewParam } from '../../hooks';
import { usePageFab } from '../../fab';
import { Col, DenseList, ViewToggle, useCollection } from '../../components/CollectionView';

type Sort = 'manual' | 'recent' | 'created' | 'title';

/** Mural em colunas: a ordem de leitura é por linhas; ao arrastar, os cartões se reorganizam ao vivo (com animação) mostrando onde a nota vai ficar. */
function Board({ notes, columns, manual, onCommit, card }: { notes: Note[]; columns: number; manual: boolean; onCommit: (ids: string[]) => void; card: (n: Note, p: { dragging: boolean; handlers: Record<string, unknown>; ref: (el: HTMLElement | null) => void }) => React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(1000);
  const [order, setOrder] = useState<string[] | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const prev = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth); return () => ro.disconnect(); }, []);
  const cols = columns > 0 ? columns : Math.max(1, Math.floor((W + 16) / (250 + 16)));
  const shown = useMemo(() => (order ? order.map((id) => notes.find((n) => n.id === id)).filter(Boolean) as Note[] : notes), [order, notes]);
  const key = shown.map((n) => n.id).join(',') + ':' + cols;
  useLayoutEffect(() => {   // FLIP: anima cada cartão do lugar antigo para o novo
    const next = new Map<string, DOMRect>();
    els.current.forEach((el, id) => {
      const r = el.getBoundingClientRect(); next.set(id, r);
      const p = prev.current.get(id);
      if (p && (Math.abs(p.left - r.left) > 1 || Math.abs(p.top - r.top) > 1)) el.animate([{ transform: `translate(${p.left - r.left}px, ${p.top - r.top}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,0,0,1)' });
    });
    prev.current = next;
  }, [key]);
  const finish = (commit: boolean) => { if (commit && order && order.join() !== notes.map((n) => n.id).join()) onCommit(order); setDrag(null); setOrder(null); };
  const over = (targetId: string) => {
    if (!drag || drag === targetId) return;
    const cur = order ?? notes.map((n) => n.id); const from = cur.indexOf(drag), to = cur.indexOf(targetId);
    if (from < 0 || to < 0) return;
    const next = cur.filter((i) => i !== drag); next.splice(to, 0, drag); setOrder(next);
  };
  return (
    <Box ref={box} onDragOver={(e) => drag && e.preventDefault()} onDrop={(e) => { e.preventDefault(); finish(true); }} sx={{ display: 'grid', gap: 2, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, alignItems: 'start' }}>
      {shown.map((n) => card(n, {
        dragging: drag === n.id,
        ref: (el) => { if (el) els.current.set(n.id, el); else els.current.delete(n.id); },
        handlers: manual && !n.pinned ? {
          draggable: true,
          onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData('text/plain', n.id); e.dataTransfer.effectAllowed = 'move'; setDrag(n.id); setOrder(notes.map((x) => x.id)); },
          onDragEnter: () => over(n.id), onDragOver: (e: React.DragEvent) => { if (drag) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } },
          onDragEnd: () => finish(false), onDrop: (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); finish(true); },
        } : {},
      }))}
    </Box>
  );
}

/** Notas organizáveis: pastas, tags, fixar, busca e ordem (manual com arrastar/setas, recentes, criadas, título). */
export function NotesList({ tableId, channelId, externalNew }: { tableId?: string; channelId?: string; externalNew?: [boolean, (v: boolean) => void] }) {
  const { c, accent } = useM3();
  const notes = useApp((s) => s.notes), tables = useApp((s) => s.tables), meId = useApp((s) => s.meId);
  const { saveNote, deleteNote, togglePin, reorderNotes } = useApp.getState();
  const [scope, setScope] = useState('all');
  const [q, setQ] = useState(''), [folder, setFolder] = useState<string | null>(null), [tag, setTag] = useState<string | null>(null), [sort, setSort] = useState<Sort>('manual'), [grouped, setGrouped] = useState(true);
  const [edit, setEdit] = useState<Note | 'new' | null>(null);
  const [d, setD] = useState({ title: '', body: '', tableId: tableId ?? '', folder: '', tags: [] as string[], color: '' });
  const columns = usePrefs((p) => p.notesColumns), setPrefs = usePrefs((p) => p.set);
  const myTables = tables.filter((t) => t.members.some((m) => m.userId === meId));
  const base = useMemo(() => notes.filter((n) => n.ownerId === meId && (tableId ? n.tableId === tableId && (channelId ? (n.channelId ?? 'c-notes') === channelId : true) : scope === 'all' || (scope === 'free' ? !n.tableId : n.tableId === scope))), [notes, meId, tableId, channelId, scope]);
  const folders = useMemo(() => [...new Set(base.map((n) => n.folder).filter(Boolean) as string[])].sort(), [base]);
  const tags = useMemo(() => [...new Set(base.flatMap((n) => n.tags ?? []))].sort(), [base]);
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return base.filter((x) => (!n || x.title.toLowerCase().includes(n) || x.body.toLowerCase().includes(n) || (x.tags ?? []).some((t) => t.toLowerCase().includes(n))) && (folder === null || (folder === '' ? !x.folder : x.folder === folder)) && (!tag || (x.tags ?? []).includes(tag)))
      .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (sort === 'title' ? a.title.localeCompare(b.title, 'pt-BR') : sort === 'recent' ? b.updatedAt - a.updatedAt : sort === 'created' ? b.createdAt - a.createdAt : a.order - b.order));
  }, [base, q, folder, tag, sort]);

  const open = (n: Note | 'new') => { setEdit(n); setD(n === 'new' ? { title: '', body: '', tableId: tableId ?? '', folder: folder ?? '', tags: tag ? [tag] : [], color: '' } : { title: n.title, body: n.body, tableId: n.tableId ?? '', folder: n.folder ?? '', tags: n.tags ?? [], color: n.color ?? '' }); };
  const ext = externalNew?.[0];
  if (ext && edit === null) { open('new'); externalNew![1](false); }
  const close = () => setEdit(null);
  const move = (id: string, to: number) => { const ids = list.map((x) => x.id).filter((x) => x !== id); ids.splice(Math.max(0, Math.min(to, ids.length)), 0, id); reorderNotes(ids); };
  const manual = sort === 'manual';

  const card = (n: Note, p: { dragging: boolean; handlers: Record<string, unknown>; ref: (el: HTMLElement | null) => void }) => {
    const a = accent(n.id, n.color || undefined); const i = list.findIndex((x) => x.id === n.id);
    return (
      <Box key={n.id} ref={p.ref} {...p.handlers}
        sx={{ p: 2.5, borderRadius: 3, bgcolor: a.container, color: a.onContainer, opacity: p.dragging ? 0.45 : 1, outline: p.dragging ? `2px dashed ${a.solid}` : 'none', cursor: manual && !n.pinned ? 'grab' : 'default', position: 'relative', transition: 'opacity .15s', '&:hover .actions': { opacity: 1 } }}>
        <Box component="button" onClick={() => open(n)} sx={{ display: 'block', width: '100%', textAlign: 'left', border: 0, p: 0, bgcolor: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer' }}>
          <Typography variant="subtitle1" sx={{ pr: 4, fontWeight: 500 }}>{n.title}</Typography>
          <Typography variant="body2" sx={{ mt: 0.5, opacity: 0.85, display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden', whiteSpace: 'pre-wrap' }}>{n.body}</Typography>
        </Box>
        <Stack direction="row" spacing={0.5} sx={{ mt: 1.5, flexWrap: 'wrap', rowGap: 0.5, alignItems: 'center' }}>
          {(n.tags ?? []).map((t) => <Chip key={t} size="small" label={`#${t}`} onClick={() => setTag(t)} sx={{ bgcolor: 'rgba(255,255,255,.45)', color: 'inherit' }} />)}
          <Typography variant="caption" sx={{ opacity: 0.7, ml: 'auto !important' }}>{!tableId && (tables.find((t) => t.id === n.tableId)?.name ?? 'Avulsa')}</Typography>
        </Stack>
        <Tooltip title={n.pinned ? 'Desafixar' : 'Fixar no topo'}><IconButton size="small" aria-label={n.pinned ? `desafixar ${n.title}` : `fixar ${n.title}`} onClick={() => togglePin(n.id)} sx={{ position: 'absolute', top: 8, right: 8, color: 'inherit' }}>{n.pinned ? <PushPin fontSize="small" /> : <PushPinOutlined fontSize="small" />}</IconButton></Tooltip>
        {manual && !n.pinned && <Box className="actions" sx={{ position: 'absolute', right: 8, bottom: 8, opacity: 0, transition: 'opacity .15s' }}>
          <IconButton size="small" aria-label={`subir ${n.title}`} disabled={i === 0} onClick={() => move(n.id, i - 1)} sx={{ color: 'inherit' }}><ArrowUp fontSize="small" /></IconButton>
          <IconButton size="small" aria-label={`descer ${n.title}`} disabled={i === list.length - 1} onClick={() => move(n.id, i + 1)} sx={{ color: 'inherit' }}><ArrowDown fontSize="small" /></IconButton>
        </Box>}
      </Box>
    );
  };
  const masonry = (ns: Note[]) => <Board notes={ns} columns={columns} manual={manual && ns === list} onCommit={(ids) => reorderNotes(ids)} card={card} />;
  const pinned = list.filter((n) => n.pinned);
  const ncols: Col<Note>[] = [
    { id: 'folder', label: 'Pasta', value: (n) => n.folder || '—', sort: (a, b) => (a.folder ?? '').localeCompare(b.folder ?? ''), on: true },
    { id: 'table', label: 'Mesa', value: (n) => tables.find((t) => t.id === n.tableId)?.name ?? 'Avulsa', sort: (a, b) => (tables.find((t) => t.id === a.tableId)?.name ?? '').localeCompare(tables.find((t) => t.id === b.tableId)?.name ?? ''), on: true },
    { id: 'tags', label: 'Etiquetas', value: (n) => n.tags.map((t) => '#' + t).join(' ') || '—', on: true },
    { id: 'at', label: 'Atualizada', value: (n) => new Date(n.updatedAt).toLocaleDateString('pt-BR'), sort: (a, b) => a.updatedAt - b.updatedAt, on: true },
    { id: 'created', label: 'Criada', value: (n) => new Date(n.createdAt).toLocaleDateString('pt-BR'), sort: (a, b) => a.createdAt - b.createdAt },
    { id: 'name', label: 'Título', value: () => null, sort: (a, b) => a.title.localeCompare(b.title) },
  ];
  const v = useCollection('notes', list, ncols, 'at');

  return (
    <Box>
      <Stack direction="row" spacing={1.5} sx={{ mb: 2, alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 220, display: 'flex', alignItems: 'center', gap: 1.5, px: 2, height: 44, borderRadius: 7, bgcolor: c.surfaceContainerHigh }}>
          <Search fontSize="small" /><InputBase fullWidth placeholder="Buscar notas" value={q} onChange={(e) => setQ(e.target.value)} inputProps={{ 'aria-label': 'buscar notas' }} />
        </Box>
        <TextField select size="small" value={sort} onChange={(e) => setSort(e.target.value as Sort)} sx={{ width: 170 }} aria-label="ordenar notas">
          <MenuItem value="manual">Ordem manual</MenuItem><MenuItem value="recent">Mais recentes</MenuItem><MenuItem value="created">Mais antigas/novas</MenuItem><MenuItem value="title">Título (A–Z)</MenuItem>
        </TextField>
        <TextField select size="small" value={columns} onChange={(e) => setPrefs({ notesColumns: Number(e.target.value) })} sx={{ width: 168 }} aria-label="colunas" slotProps={{ select: { renderValue: (v) => (Number(v) === 0 ? 'Colunas: auto' : `${v} coluna${Number(v) > 1 ? 's' : ''}`) } }}>{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => <MenuItem key={n} value={n}>{n === 0 ? 'Automático' : `${n} coluna${n > 1 ? 's' : ''}`}</MenuItem>)}</TextField>
        <FormControlLabel control={<Switch size="small" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} />} label="Por pasta" />
        <ViewToggle view={v} />
        {tableId && <Button variant="contained" onClick={() => open('new')}>Nova nota</Button>}
      </Stack>
      <Stack direction="row" spacing={1} sx={{ mb: 1.5, overflowX: 'auto', pb: 0.5 }}>
        {!tableId && [['all', 'Todas'], ['free', 'Avulsas'], ...myTables.map((t) => [t.id, t.name])].map(([k, l]) => <Chip key={k} label={l} clickable variant={scope === k ? 'filled' : 'outlined'} color={scope === k ? 'primary' : 'default'} onClick={() => setScope(k)} />)}
      </Stack>
      {(folders.length > 0 || tags.length > 0) && (
        <Stack direction="row" spacing={0.75} sx={{ mb: 2, flexWrap: 'wrap', rowGap: 0.75, alignItems: 'center' }}>
          {folders.length > 0 && <><Chip icon={<FolderIcon />} size="small" label="Todas as pastas" variant={folder === null ? 'filled' : 'outlined'} onClick={() => setFolder(null)} />
            {folders.map((f) => <Chip key={f} size="small" label={f} variant={folder === f ? 'filled' : 'outlined'} color={folder === f ? 'primary' : 'default'} onClick={() => setFolder(folder === f ? null : f)} />)}
            <Chip size="small" label="Sem pasta" variant={folder === '' ? 'filled' : 'outlined'} onClick={() => setFolder(folder === '' ? null : '')} /></>}
          {tags.map((t) => <Chip key={t} size="small" label={`#${t}`} variant={tag === t ? 'filled' : 'outlined'} color={tag === t ? 'secondary' : 'default'} onClick={() => setTag(tag === t ? null : t)} />)}
        </Stack>
      )}
      {list.length === 0 ? <EmptyState title={base.length ? 'Nada encontrado' : 'Nenhuma nota'} body={base.length ? 'Tente outra busca ou limpe os filtros.' : 'Anote ideias, pistas e planos de sessão.'} action={<Button variant="contained" onClick={() => open('new')}>Nova nota</Button>} />
        : v.mode === 'list' ? <DenseList items={v.items} cols={v.cols} id={(n) => n.id} primary={(n) => n.title} onOpen={(n) => open(n)} />
        : grouped && folders.length > 0 && !q ? (
          <Stack spacing={3}>
            {pinned.length > 0 && <Box><Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>Fixadas</Typography>{masonry(pinned)}</Box>}
            {[...folders, ''].map((f) => { const ns = list.filter((n) => !n.pinned && (n.folder ?? '') === f); return ns.length ? <Box key={f || '_'}><Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>{f || 'Sem pasta'}</Typography>{masonry(ns)}</Box> : null; })}
          </Stack>
        ) : masonry(list)}

      <Dialog open={edit !== null} onClose={close} fullWidth maxWidth="sm">
        <DialogTitle>{edit === 'new' ? 'Nova nota' : 'Editar nota'}</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
          <TextField label="Título" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} autoFocus />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <Autocomplete freeSolo options={folders} inputValue={d.folder} onInputChange={(_, v) => setD((x) => ({ ...x, folder: v }))} sx={{ flex: 1 }} renderInput={(p) => <TextField {...p} label="Pasta" placeholder="(sem pasta)" />} />
            {!tableId && <TextField select label="Mesa" value={d.tableId} onChange={(e) => setD({ ...d, tableId: e.target.value })} sx={{ flex: 1 }}><MenuItem value="">Avulsa</MenuItem>{myTables.map((t) => <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>)}</TextField>}
          </Stack>
          <Autocomplete multiple freeSolo options={tags} value={d.tags} onChange={(_, v) => setD({ ...d, tags: v.map((x) => x.replace(/^#/, '').trim()).filter(Boolean) })} renderInput={(p) => <TextField {...p} label="Tags" placeholder="Digite e Enter" />} />
          <Box><Typography variant="caption" color="text.secondary">Cor</Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
              <Chip size="small" label="Automática" variant={d.color ? 'outlined' : 'filled'} onClick={() => setD({ ...d, color: '' })} />
              {TABLE_COLORS.map((col) => <Box key={col} component="button" aria-label={`cor ${col}`} onClick={() => setD({ ...d, color: col })} sx={{ width: 26, height: 26, borderRadius: '50%', bgcolor: col, border: `3px solid ${d.color === col ? c.onSurface : 'transparent'}`, cursor: 'pointer', p: 0 }} />)}
            </Stack></Box>
          <TextField label="Texto" multiline minRows={7} value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} />
        </DialogContent>
        <DialogActions>
          {edit && edit !== 'new' && <Button color="error" onClick={() => { deleteNote(edit.id); close(); }} sx={{ mr: 'auto' }}>Excluir</Button>}
          <Button onClick={close}>Cancelar</Button>
          <Button variant="contained" onClick={() => { saveNote({ id: edit && edit !== 'new' ? edit.id : undefined, tableId: d.tableId || null, channelId: tableId ? channelId ?? null : undefined, title: d.title || 'Sem título', body: d.body, folder: d.folder.trim(), tags: d.tags, color: d.color }); close(); }}>Salvar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
export function NotesPage() {
  const nw = useNewParam();
  usePageFab('Nova nota', () => nw[1](true));
  return (<><PageHeader title="Notas" subtitle="Avulsas ou associadas a uma mesa · pastas, tags, fixadas e ordem manual" /><NotesList externalNew={nw} /></>);
}
