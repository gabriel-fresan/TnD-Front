import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Autocomplete, Avatar, Box, Button, Chip, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputBase, ListItemButton, ListItemText, Menu, MenuItem, Paper, Stack, Switch, TextField, Tooltip, Typography } from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Search from '@mui/icons-material/Search';
import Edit from '@mui/icons-material/EditOutlined';
import MenuBook from '@mui/icons-material/MenuBookOutlined';
import FolderIcon from '@mui/icons-material/FolderOutlined';
import ScheduleIcon from '@mui/icons-material/ScheduleOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { wikiSnippet, WikiPage, WikiScope, backlinks, extractTags, outline, scopeKey, unresolvedLinks, useApp, useWikiUi, userName } from '@td/core';
import { useM3 } from '../../theme';
import { EmptyState, UserAvatar } from '../../components/ui';
import { WikiView } from './WikiView';
import { useWiki } from './useWiki';

const snippet = (body: string) => wikiSnippet(body);

function Editor({ page, scope, folders }: { page: WikiPage; scope: WikiScope; folders: string[] }) {
  const { c } = useM3();
  const savePage = useApp((s) => s.savePage), pages = useApp((s) => s.pages);
  const [title, setTitle] = useState(page.title), [body, setBody] = useState(page.body), [folder, setFolder] = useState(page.folder ?? '');
  const [caret, setCaret] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef({ title, body, folder }); latest.current = { title, body, folder };
  const flush = () => { clearTimeout(timer.current); const l = latest.current; if (l.title !== page.title || l.body !== page.body || l.folder !== (page.folder ?? '')) savePage({ id: page.id, scope, title: l.title.trim() || 'Sem título', body: l.body, folder: l.folder.trim() }); };
  useEffect(() => () => flush(), [page.id]);
  const schedule = () => { clearTimeout(timer.current); timer.current = setTimeout(flush, 600); };
  const others = useMemo(() => pages.filter((p) => p.scope.kind === scope.kind && p.scope.id === scope.id && (p.scope.ch ?? null) === (scope.ch ?? null) && p.status === 'published' && p.id !== page.id), [pages, scope, page.id]);
  const m = /\[\[([^\]]*)$/.exec(body.slice(0, caret));
  const sugg = m ? others.filter((p) => p.title.toLowerCase().includes(m[1].toLowerCase())).slice(0, 6) : [];
  const insert = (t: string) => { const before = body.slice(0, caret).replace(/\[\[[^\]]*$/, `[[${t}]]`); setBody(before + body.slice(caret)); setCaret(before.length); schedule(); };
  return (
    <Box>
      <InputBase fullWidth value={title} placeholder="Título" onChange={(e) => { setTitle(e.target.value); schedule(); }} onBlur={flush} inputProps={{ 'aria-label': 'título da nota' }} sx={{ fontSize: 32, fontWeight: 400, mb: 1 }} />
      <Autocomplete freeSolo size="small" options={folders} inputValue={folder} onInputChange={(_, v) => { setFolder(v); schedule(); }} sx={{ maxWidth: 280, mb: 2 }} renderInput={(p) => <TextField {...p} label="Pasta" placeholder="(raiz)" />} />
      <InputBase fullWidth multiline minRows={14} autoFocus value={body} placeholder="Escreva… use [[links]], #tags, **negrito**, > citação" onBlur={flush}
        onChange={(e) => { setBody(e.target.value); setCaret(e.target.selectionStart ?? e.target.value.length); schedule(); }}
        onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart ?? 0)} inputProps={{ 'aria-label': 'texto da nota' }} sx={{ alignItems: 'flex-start', fontSize: 16, lineHeight: 1.7 }} />
      {sugg.length > 0 && (
        <Box role="listbox" sx={{ mt: 1, border: `1px solid ${c.outlineVariant}`, borderRadius: 1, bgcolor: c.surfaceContainerHigh, overflow: 'hidden', maxWidth: 360 }}>
          {sugg.map((p) => <ListItemButton key={p.id} dense role="option" onMouseDown={(e) => { e.preventDefault(); insert(p.title); }}><ListItemText primary={p.title} secondary={p.folder} /></ListItemButton>)}
        </Box>
      )}
    </Box>
  );
}

function Details({ page, pages, onOpen, onCreate }: { page: WikiPage; pages: WikiPage[]; onOpen: (id: string) => void; onCreate: (t: string) => void }) {
  const { c } = useM3();
  const users = useApp((s) => s.users);
  const [open, setOpen] = useState(false);
  const back = backlinks(pages, page), out = unresolvedLinks(pages, page), tags = extractTags(page.body), heads = outline(page.body);
  return (
    <Box sx={{ mt: 4 }}>
      <Button onClick={() => setOpen((o) => !o)} endIcon={<ExpandMore sx={{ transform: open ? 'rotate(180deg)' : 'none' }} />} sx={{ color: 'text.secondary' }}>Detalhes · {back.length} links recebidos · {tags.length} tags</Button>
      <Collapse in={open}>
        <Paper elevation={0} sx={{ p: 2, mt: 1, display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, bgcolor: c.surfaceContainerLow }}>
          <Box><Typography variant="subtitle2">Links recebidos</Typography>{back.length ? back.map((p) => <Box key={p.id}><Button size="small" sx={{ p: 0, minWidth: 0 }} onClick={() => onOpen(p.id)}>{p.title}</Button></Box>) : <Typography variant="body2" color="text.secondary">Nenhuma página linka para cá.</Typography>}</Box>
          <Box><Typography variant="subtitle2">Links sem página</Typography>{out.length ? out.map((t) => <Box key={t}><Button size="small" sx={{ p: 0, minWidth: 0, textDecoration: 'underline dashed' }} onClick={() => onCreate(t)}>{t}</Button></Box>) : <Typography variant="body2" color="text.secondary">Nenhum.</Typography>}</Box>
          <Box><Typography variant="subtitle2">Tags</Typography>{tags.length ? tags.map((t) => <Chip key={t} size="small" label={`#${t}`} sx={{ mr: 0.5, mb: 0.5 }} />) : <Typography variant="body2" color="text.secondary">Sem tags. Use #tag no texto.</Typography>}</Box>
          <Box><Typography variant="subtitle2">Estrutura</Typography>{heads.length ? heads.map((h, i) => <Typography key={i} variant="body2" sx={{ pl: (h.level - 1) * 1.5 }}>{h.text}</Typography>) : <Typography variant="body2" color="text.secondary">Sem títulos.</Typography>}</Box>
          <Typography variant="caption" color="text.secondary" sx={{ gridColumn: '1 / -1' }}>Autor: {userName(users, page.authorId)} · atualizada em {new Date(page.updatedAt).toLocaleString('pt-BR')}</Typography>
        </Paper>
      </Collapse>
    </Box>
  );
}

/** Wiki: visão geral com busca, filtros e tags; ao abrir uma página mostra só a página (sem abas nem barra lateral). */
export function WikiWorkspace({ scope, canWrite = true }: { scope: WikiScope; canWrite?: boolean; explorer?: boolean }) {
  const { c } = useM3();
  const sk = scopeKey(scope);
  const { list, mode, reviewer, canEditPage, canCreate } = useWiki(scope, canWrite);
  const { savePage, deletePage, reviewPage } = useApp.getState();
  const users = useApp((s) => s.users);
  const { active, mode: viewMode, open, close, setMode } = useWikiUi();
  const [sp] = useSearchParams();
  const [q, setQ] = useState(''), [folder, setFolder] = useState<string | null>(null), [tags, setTags] = useState<string[]>([]), [status, setStatus] = useState<'all' | 'pending'>('all');
  const [sort, setSort] = useState<'recent' | 'title' | 'author'>('recent'), [grouped, setGrouped] = useState(false);
  const [moreEl, setMoreEl] = useState<HTMLElement | null>(null), [moving, setMoving] = useState(false), [moveTo, setMoveTo] = useState('');
  const paramPage = sp.get('page');
  useEffect(() => { if (paramPage && list.some((p) => p.id === paramPage)) open(sk, paramPage); }, [paramPage]);

  const page = list.find((p) => p.id === active[sk]) ?? null;
  const published = useMemo(() => list.filter((p) => p.status === 'published'), [list]);
  const folders = useMemo(() => [...new Set(list.map((p) => p.folder?.trim()).filter(Boolean) as string[])].sort(), [list]);
  const tagCount = useMemo(() => { const m = new Map<string, number>(); for (const p of list) for (const t of extractTags(p.body)) m.set(t, (m.get(t) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }, [list]);
  const pending = list.filter((p) => p.status !== 'published').length;
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return list.filter((p) => (!n || p.title.toLowerCase().includes(n) || p.body.toLowerCase().includes(n) || extractTags(p.body).some((t) => t.toLowerCase().includes(n.replace(/^#/, ''))))
      && (folder === null || (folder === '' ? !p.folder : p.folder === folder)) && tags.every((t) => extractTags(p.body).includes(t)) && (status === 'all' || p.status !== 'published'))
      .sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title, 'pt-BR') : sort === 'author' ? userName(users, a.authorId).localeCompare(userName(users, b.authorId)) : b.updatedAt - a.updatedAt);
  }, [list, q, folder, tags, status, sort, users]);
  const filtering = q || folder !== null || tags.length > 0 || status !== 'all';
  const newNote = (title = 'Sem título', fld?: string) => { const id = savePage({ scope, title, body: '', folder: fld ?? (folder || undefined) }); open(sk, id, 'edit'); };

  const cardOf = (p: WikiPage) => {
    const t = extractTags(p.body);
    return (
      <Paper key={p.id} elevation={0} component="article" onClick={() => open(sk, p.id)} sx={{ p: 2, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 0.75, '&:hover': { bgcolor: c.surfaceContainerHigh } }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="subtitle1" noWrap sx={{ flex: 1, fontWeight: 500 }}>{p.title || 'Sem título'}</Typography>
          {p.status !== 'published' && <Chip size="small" icon={<ScheduleIcon />} label={p.status === 'pending' ? 'Pendente' : 'Rejeitada'} color={p.status === 'pending' ? 'warning' : 'error'} />}
        </Stack>
        {p.folder && <Typography variant="caption" color="text.secondary"><FolderIcon sx={{ fontSize: 13, verticalAlign: -2, mr: 0.5 }} />{p.folder}</Typography>}
        <Typography variant="body2" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', minHeight: 60 }}>{snippet(p.body) || 'Página vazia'}</Typography>
        <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', rowGap: 0.5 }}>{t.slice(0, 4).map((x) => <Chip key={x} size="small" label={`#${x}`} onClick={(e) => { e.stopPropagation(); setTags((s) => (s.includes(x) ? s : [...s, x])); }} />)}</Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 'auto' }}><UserAvatar id={p.authorId} size={20} /><Typography variant="caption" color="text.secondary">{userName(users, p.authorId)} · {new Date(p.updatedAt).toLocaleDateString('pt-BR')}</Typography></Stack>
      </Paper>
    );
  };
  const grid = (ps: WikiPage[]) => <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>{ps.map(cardOf)}</Box>;

  /* ---------- Página aberta ---------- */
  if (page) {
    const editable = canEditPage(page), editing = editable && viewMode[page.id] === 'edit';
    return (
      <Box sx={{ maxWidth: 820, mx: 'auto' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2 }}>
          <Button startIcon={<ArrowBack />} onClick={() => close(sk, page.id)}>Todas as páginas</Button>
          <Box sx={{ flex: 1 }} />
          {editable && <Tooltip title={editing ? 'Leitura' : 'Editar'}><IconButton aria-label={editing ? 'modo leitura' : 'modo edição'} onClick={() => setMode(page.id, editing ? 'read' : 'edit')}>{editing ? <MenuBook /> : <Edit />}</IconButton></Tooltip>}
          {editable && <><IconButton aria-label="mais ações" onClick={(e) => setMoreEl(e.currentTarget)}><MoreVert /></IconButton>
            <Menu anchorEl={moreEl} open={!!moreEl} onClose={() => setMoreEl(null)}>
              <MenuItem onClick={() => { setMoreEl(null); setMoveTo(page.folder ?? ''); setMoving(true); }}>Mover para pasta…</MenuItem>
              <MenuItem sx={{ color: 'error.main' }} onClick={() => { setMoreEl(null); close(sk, page.id); deletePage(page.id); }}>Excluir</MenuItem>
            </Menu></>}
        </Stack>
        {page.status !== 'published' && (
          <Alert severity={page.status === 'pending' ? 'warning' : 'error'} sx={{ mb: 2 }} action={reviewer && page.status === 'pending' ? <><Button color="inherit" onClick={() => reviewPage(page.id, true)}>Aprovar</Button><Button color="inherit" onClick={() => reviewPage(page.id, false)}>Rejeitar</Button></> : undefined}>
            {page.status === 'pending' ? `Aguardando aprovação do mestre · ${userName(users, page.authorId)}` : 'Artigo rejeitado'}
          </Alert>
        )}
        {editing ? <Editor key={page.id} page={page} scope={scope} folders={folders} /> : (
          <>
            {page.folder && <Typography variant="caption" color="text.secondary">{page.folder} /</Typography>}
            <Typography variant="h4" sx={{ mb: 2, fontWeight: 400 }}>{page.title || 'Sem título'}</Typography>
            {page.body.trim() ? <WikiView body={page.body} pages={published} onOpen={(id) => open(sk, id)} onCreate={canCreate ? newNote : undefined} /> : <Typography color="text.secondary">Página vazia.{editable && ' Clique no lápis para escrever.'}</Typography>}
          </>
        )}
        <Details page={page} pages={published} onOpen={(id) => open(sk, id)} onCreate={newNote} />
        <Dialog open={moving} onClose={() => setMoving(false)} fullWidth maxWidth="xs">
          <DialogTitle>Mover para pasta</DialogTitle>
          <DialogContent sx={{ pt: '8px !important' }}><Autocomplete freeSolo options={folders} inputValue={moveTo} onInputChange={(_, v) => setMoveTo(v)} renderInput={(p) => <TextField {...p} autoFocus label="Pasta" helperText="Vazio = raiz. Digite um nome novo para criar a pasta." />} /></DialogContent>
          <DialogActions><Button onClick={() => setMoving(false)}>Cancelar</Button><Button variant="contained" onClick={() => { savePage({ id: page.id, scope, title: page.title, body: page.body, folder: moveTo.trim() }); setMoving(false); }}>Mover</Button></DialogActions>
        </Dialog>
      </Box>
    );
  }

  /* ---------- Visão geral ---------- */
  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto' }}>
      <Stack direction="row" spacing={1.5} sx={{ mb: 2, alignItems: 'center' }}>
        <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 1.5, px: 2, height: 52, borderRadius: 7, bgcolor: c.surfaceContainerHigh }}>
          <Search /><InputBase fullWidth placeholder="Buscar em títulos, textos e tags" value={q} onChange={(e) => setQ(e.target.value)} inputProps={{ 'aria-label': 'buscar na wiki' }} />
        </Box>
        {canCreate && <Button variant="contained" onClick={() => newNote()}>{mode === 'propose' ? 'Propor página' : 'Nova página'}</Button>}
      </Stack>

      <Stack direction="row" spacing={1} sx={{ mb: 1.5, alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
        <Chip icon={<FolderIcon />} label="Todas as pastas" variant={folder === null ? 'filled' : 'outlined'} color={folder === null ? 'primary' : 'default'} onClick={() => setFolder(null)} />
        {folders.map((f) => <Chip key={f} label={f} variant={folder === f ? 'filled' : 'outlined'} color={folder === f ? 'primary' : 'default'} onClick={() => setFolder(folder === f ? null : f)} />)}
        {folders.length > 0 && <Chip label="Sem pasta" variant={folder === '' ? 'filled' : 'outlined'} color={folder === '' ? 'primary' : 'default'} onClick={() => setFolder(folder === '' ? null : '')} />}
        {pending > 0 && <Chip icon={<ScheduleIcon />} label={`${pending} aguardando aprovação`} variant={status === 'pending' ? 'filled' : 'outlined'} color="warning" onClick={() => setStatus(status === 'pending' ? 'all' : 'pending')} />}
        <Box sx={{ flex: 1 }} />
        <FormControlLabel control={<Switch size="small" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} />} label="Agrupar por pasta" />
        <TextField select size="small" value={sort} onChange={(e) => setSort(e.target.value as 'recent')} sx={{ width: 150 }} aria-label="ordenar">
          <MenuItem value="recent">Mais recentes</MenuItem><MenuItem value="title">Título (A–Z)</MenuItem><MenuItem value="author">Autor</MenuItem>
        </TextField>
      </Stack>
      {tagCount.length > 0 && (
        <Stack direction="row" spacing={0.5} sx={{ mb: 2, flexWrap: 'wrap', rowGap: 0.5, alignItems: 'center' }}>
          <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>Tags:</Typography>
          {tagCount.map(([t, n]) => <Chip key={t} size="small" label={`#${t} · ${n}`} variant={tags.includes(t) ? 'filled' : 'outlined'} color={tags.includes(t) ? 'secondary' : 'default'} onClick={() => setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]))} />)}
        </Stack>
      )}
      {filtering && <Stack direction="row" spacing={1} sx={{ mb: 2, alignItems: 'center' }}><Typography variant="body2" color="text.secondary">{shown.length} de {list.length} páginas</Typography><Button size="small" onClick={() => { setQ(''); setFolder(null); setTags([]); setStatus('all'); }}>Limpar filtros</Button></Stack>}

      {list.length === 0 ? <EmptyState title="Esta wiki ainda está vazia" body={canCreate ? 'Crie a primeira página para começar.' : 'Quando alguém publicar, as páginas aparecem aqui.'} action={canCreate ? <Button variant="contained" onClick={() => newNote()}>{mode === 'propose' ? 'Propor página' : 'Nova página'}</Button> : undefined} />
        : shown.length === 0 ? <EmptyState title="Nada encontrado" body="Tente outra busca ou limpe os filtros." action={<Button onClick={() => { setQ(''); setFolder(null); setTags([]); setStatus('all'); }}>Limpar filtros</Button>} />
        : grouped ? <Stack spacing={3}>{[...folders, ''].map((f) => { const ps = shown.filter((p) => (p.folder ?? '') === f); return ps.length ? <Box key={f || '_'}><Typography variant="subtitle1" sx={{ mb: 1, fontWeight: 500 }}><FolderIcon sx={{ fontSize: 18, verticalAlign: -3, mr: 0.5 }} />{f || 'Sem pasta'} <Typography component="span" variant="caption" color="text.secondary">{ps.length}</Typography></Typography>{grid(ps)}</Box> : null; })}</Stack>
        : grid(shown)}
    </Box>
  );
}
