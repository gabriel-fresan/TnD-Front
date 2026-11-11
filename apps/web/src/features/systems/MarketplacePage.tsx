import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Box, Button, Card, CardActionArea, CardContent, Chip, Collapse, Divider, InputBase, Menu, MenuItem, Radio, Snackbar, Stack, Tab, Tabs, TextField, Typography, useMediaQuery } from '@mui/material';
import Tune from '@mui/icons-material/Tune';
import SearchIcon from '@mui/icons-material/Search';
import { isGm, normMap, useApp, useMapStore, userName, libraryMapData, countFields } from '@td/core';
import { CardGrid, Cover, EmptyState, PageHeader, UserAvatar } from '../../components/ui';
import { MapThumb } from '../../components/MapThumb';
import { Preview } from '../creator/SheetsPage';
import { Col, DenseList, ViewToggle, useCollection } from '../../components/CollectionView';
import { useM3 } from '../../theme';

type Kind = 'all' | 'systems' | 'sheets' | 'maps';
type Item = { id: string; kind: Kind; name: string; summary: string; tags: string[]; authorId: string; at: number; systemId?: string | null; mine: boolean; used: boolean };
const KINDS: [Kind, string][] = [['all', 'Tudo'], ['systems', 'Sistemas'], ['sheets', 'Fichas'], ['maps', 'Mapas']];
const KIND_LABEL = { systems: 'Sistema', sheets: 'Ficha', maps: 'Mapa' } as const;
const PAGE = 24;

export function MarketplacePage() {
  const { c } = useM3();
  const nav = useNavigate();
  const systems = useApp((s) => s.systems), users = useApp((s) => s.users), tables = useApp((s) => s.tables), pages = useApp((s) => s.pages), meId = useApp((s) => s.meId);
  const sheets = useApp((s) => s.savedSheets), maps = useApp((s) => s.savedMaps), mapData = useMapStore((s) => s.maps);
  const { setTableSystem, importPublishedSheet, importPublishedMap } = useApp.getState();
  const [sp, setSp] = useSearchParams();
  const kind = (sp.get('t') ?? 'all') as Kind, shown = Number(sp.get('n') ?? PAGE), scope = sp.get('f') ?? 'all', q = sp.get('q') ?? '', sort = sp.get('o') ?? 'recent', sys = sp.get('s') ?? '', tags = (sp.get('tag') ?? '').split(',').filter(Boolean);
  const set = (p: Record<string, string | null>) => setSp((o) => { const n = new URLSearchParams(o); for (const [k, v] of Object.entries(p)) v ? n.set(k, v) : n.delete(k); return n; }, { replace: true });
  const [menu, setMenu] = useState<{ el: HTMLElement; id: string } | null>(null); const [toast, setToast] = useState<{ msg: string; to?: string } | null>(null);
  const gmTables = tables.filter((t) => isGm(t, meId));
  const usedIds = new Set(tables.filter((t) => t.members.some((m) => m.userId === meId)).map((t) => t.systemId));

  const all = useMemo<Item[]>(() => [
    ...systems.filter((s) => s.published).map((s): Item => ({ id: s.id, kind: 'systems', name: s.name, summary: s.summary, tags: s.tags ?? [], authorId: s.authorId, at: s.updatedAt, mine: s.authorId === meId, used: usedIds.has(s.id) })),
    ...sheets.filter((s) => s.published).map((s): Item => ({ id: s.id, kind: 'sheets', name: s.name, summary: s.summary ?? '', tags: s.tags ?? [], authorId: s.ownerId, at: s.updatedAt, mine: s.ownerId === meId, used: false })),
    ...maps.filter((s) => s.published).map((s): Item => ({ id: s.id, kind: 'maps', name: s.name, summary: s.summary ?? '', tags: s.tags ?? [], authorId: s.ownerId, at: s.updatedAt, systemId: s.systemId, mine: s.ownerId === meId, used: false })),
  ], [systems, sheets, maps, meId, tables]);
  const ofKind = kind === 'all' ? all : all.filter((i) => i.kind === kind);
  const counts = (k: Kind) => (k === 'all' ? all.length : all.filter((i) => i.kind === k).length);
  const [tagQ, setTagQ] = useState(''); const [moreTags, setMoreTags] = useState(false); const [rail, setRail] = useState(() => { try { return localStorage.getItem('td-market-filters') === '1'; } catch { return false; } });
  const toggleRail = () => setRail((r) => { try { localStorage.setItem('td-market-filters', r ? '0' : '1'); } catch { /* sem armazenamento */ } return !r; });
  const wide = useMediaQuery('(min-width:1000px)');
  const tagCounts = useMemo(() => { const m = new Map<string, number>(); ofKind.forEach((i) => i.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1))); return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }, [ofKind]);
  const filtered = !!(q || scope !== 'all' || tags.length || sys);
  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const r = ofKind.filter((i) => (!ql || `${i.name} ${i.summary} ${i.tags.join(' ')} ${userName(users, i.authorId)}`.toLowerCase().includes(ql))
      && (scope === 'all' || (scope === 'mine' ? i.mine : scope === 'others' ? !i.mine : i.used))
      && tags.every((t) => i.tags.includes(t)) && (!sys || i.systemId === sys));
    return r.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : b.at - a.at);
  }, [ofKind, q, scope, tags.join(','), sys, sort, users]);
  const scopes: [string, string][] = [['all', 'Todos'], ['others', 'Da comunidade'], ['mine', 'Meus'], ...(kind === 'systems' || kind === 'all' ? [['used', 'Em uso nas minhas mesas'] as [string, string]] : [])];
  const toggleTag = (t: string) => set({ tag: (tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t]).join(',') || null, n: null });
  const reset = () => setSp({ t: kind }, { replace: true });

  const dataOf = (id: string) => mapData[`lib/${id}`] ?? libraryMapData[id];
  const fieldCount = (t: Parameters<typeof countFields>[0]) => countFields(t);
  const pageCount = (id: string) => pages.filter((p) => p.scope.kind === 'system' && p.scope.id === id && p.status === 'published').length;
  const useIt = (e: React.MouseEvent<HTMLElement>, id: string) => { e.preventDefault(); e.stopPropagation(); setMenu({ el: e.currentTarget, id }); };
  const importIt = (i: Item) => {
    if (i.kind === 'sheets') { const id = importPublishedSheet(i.id); if (id) setToast({ msg: `“${i.name}” foi para as suas fichas`, to: `/sheets/${id}` }); }
    else { const id = importPublishedMap(i.id); if (id) setToast({ msg: `“${i.name}” foi para os seus mapas`, to: `/maps/${id}` }); }
  };

  const meta = (i: Item) => {
    if (i.kind === 'systems') { const s = systems.find((x) => x.id === i.id)!; return `${pageCount(i.id)} páginas · ${fieldCount(s.template)} campos${s.sheets?.length ? ` · +${s.sheets.length} fichas` : ''}`; }
    if (i.kind === 'sheets') return `${fieldCount(sheets.find((x) => x.id === i.id)!.template)} campos`;
    const d = normMap(dataOf(i.id)); return `${d.tokens.length} tokens · ${d.walls.length + d.strokes.length} traços${d.bg.snap ? ' · snap' : ''}${i.systemId ? ` · ${systems.find((s) => s.id === i.systemId)?.name ?? ''}` : ''}`;
  };
  const cover = (i: Item) => i.kind === 'systems' ? <Cover seed={i.id} height={84} /> : i.kind === 'sheets' ? <Preview template={sheets.find((x) => x.id === i.id)!.template} /> : <MapThumb data={dataOf(i.id)} height={120} />;
  const link = (i: Item) => i.kind === 'systems' ? `/systems/${i.id}` : i.kind === 'maps' ? (i.mine ? `/maps/${i.id}` : '') : (i.mine ? `/sheets/${i.id}` : '');
  const action = (i: Item) => i.kind === 'systems' ? <Button size="small" disabled={!gmTables.length} onClick={(e) => useIt(e, i.id)}>Usar</Button>
    : i.mine ? <Button size="small" component={Link} to={link(i)}>Abrir</Button> : <Button size="small" onClick={() => importIt(i)} sx={{ bgcolor: c.secondaryContainer, color: c.onSecondaryContainer }}>Copiar</Button>;

  const cols: Col<Item>[] = [
    { id: 'kind', label: 'Tipo', value: (i) => KIND_LABEL[i.kind as Exclude<Kind, 'all'>], sort: (a, b) => a.kind.localeCompare(b.kind), on: true },
    { id: 'author', label: 'Autor', value: (i) => userName(users, i.authorId), sort: (a, b) => userName(users, a.authorId).localeCompare(userName(users, b.authorId)), on: true },
    { id: 'tags', label: 'Etiquetas', value: (i) => i.tags.join(', ') || '—', on: true },
    { id: 'info', label: 'Detalhes', value: meta, width: 'minmax(160px, 1.5fr)' },
    { id: 'at', label: 'Atualizado', value: (i) => new Date(i.at).toLocaleDateString('pt-BR'), sort: (a, b) => a.at - b.at, on: true },
    { id: 'name', label: 'Nome', value: () => null, sort: (a, b) => a.name.localeCompare(b.name) },
  ];
  const v = useCollection('marketplace', list, cols, 'at');
  const showShelves = kind === 'all' && !filtered;
  const Card_ = (i: Item) => (
    <Card key={`${i.kind}-${i.id}`} elevation={0} sx={{ borderRadius: 3, display: 'flex', flexDirection: 'column' }}>
      <CardActionArea component={link(i) ? Link : 'div'} {...(link(i) ? { to: link(i) } : {})} sx={{ flex: 1 }} onClick={!link(i) ? () => importIt(i) : undefined}>
        {cover(i)}
        <CardContent>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="subtitle1" noWrap sx={{ flex: 1 }}>{i.name}</Typography>{kind === 'all' && <Chip size="small" label={KIND_LABEL[i.kind as Exclude<Kind, 'all'>]} />}</Stack>
          <Typography variant="body2" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', minHeight: 40 }}>{i.summary || 'Sem resumo.'}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{meta(i)}</Typography>
          {i.tags.length > 0 && <Stack direction="row" spacing={0.5} sx={{ mt: 1, flexWrap: 'wrap', rowGap: 0.5 }}>{i.tags.slice(0, 3).map((t) => <Chip key={t} size="small" label={t} variant="outlined" onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleTag(t); }} />)}{i.tags.length > 3 && <Chip size="small" variant="outlined" label={`+${i.tags.length - 3}`} />}</Stack>}
        </CardContent>
      </CardActionArea>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, pb: 2 }}>
        <UserAvatar id={i.authorId} size={24} /><Typography variant="caption" sx={{ flex: 1 }} noWrap>{userName(users, i.authorId)}</Typography>
        <Chip size="small" label="Grátis" />{action(i)}
      </Box>
    </Card>
  );
  const grid = (items: Item[]) => <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>{items.map(Card_)}</Box>;
  const facets = (
    <Stack spacing={2.5} sx={{ width: wide ? 260 : '100%', flexShrink: 0 }}>
      <Box><Typography variant="subtitle2" sx={{ mb: 0.5 }}>Origem</Typography>
        {scopes.map(([k, l]) => <Box key={k} component="label" sx={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}><Radio size="small" checked={scope === k} onChange={() => set({ f: k === 'all' ? null : k, n: null })} /><Typography variant="body2">{l}</Typography></Box>)}</Box>
      {(kind === 'maps' || kind === 'all') && <TextField select size="small" label="Compatível com o sistema" value={sys} onChange={(e) => set({ s: e.target.value || null, n: null })}><MenuItem value="">Qualquer</MenuItem>{systems.filter((x) => x.published).map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}</TextField>}
      <TextField select size="small" label="Ordenar" value={sort} onChange={(e) => set({ o: e.target.value === 'recent' ? null : e.target.value })}><MenuItem value="recent">Mais recentes</MenuItem><MenuItem value="name">Nome (A–Z)</MenuItem></TextField>
      <Box>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>Etiquetas {tags.length > 0 && <Chip size="small" label={`${tags.length} ativas`} color="primary" sx={{ ml: 0.5 }} />}</Typography>
        <InputBase placeholder="Procurar etiqueta" value={tagQ} onChange={(e) => setTagQ(e.target.value)} sx={{ px: 1.5, height: 36, borderRadius: 2, bgcolor: c.surfaceContainerHigh, width: '100%', mb: 1 }} inputProps={{ 'aria-label': 'procurar etiqueta' }} />
        <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', rowGap: 0.75, maxHeight: moreTags || tagQ ? 260 : undefined, overflowY: 'auto' }}>
          {[...tagCounts.filter(([t]) => tags.includes(t)), ...tagCounts.filter(([t]) => !tags.includes(t) && t.toLowerCase().includes(tagQ.toLowerCase()))].slice(0, moreTags || tagQ ? 200 : 12).map(([t, n]) => <Chip key={t} size="small" label={`${t} · ${n}`} clickable color={tags.includes(t) ? 'primary' : 'default'} variant={tags.includes(t) ? 'filled' : 'outlined'} onClick={() => toggleTag(t)} />)}
        </Stack>
        {!tagQ && tagCounts.length > 12 && <Button size="small" onClick={() => setMoreTags((m) => !m)} sx={{ mt: 0.5 }}>{moreTags ? 'Mostrar menos' : `Ver todas (${tagCounts.length})`}</Button>}
        {tagCounts.length === 0 && <Typography variant="caption" color="text.secondary">Nenhuma etiqueta aqui.</Typography>}
      </Box>
      {filtered && <Button onClick={reset}>Limpar filtros</Button>}
    </Stack>
  );
  const shelf = (k: Exclude<Kind, 'all'>, title: string) => { const items = all.filter((i) => i.kind === k).sort((a, b) => b.at - a.at); if (!items.length) return null; return (
    <Box key={k} sx={{ mb: 4 }}>
      <Stack direction="row" sx={{ alignItems: 'baseline', mb: 1.5 }}><Typography variant="h6" sx={{ flex: 1, fontWeight: 500 }}>{title}</Typography><Button size="small" onClick={() => setSp({ t: k })}>Ver todos ({items.length})</Button></Stack>
      <Box sx={{ display: 'grid', gridAutoFlow: 'column', gridAutoColumns: 'minmax(260px, 300px)', gap: 2, overflowX: 'auto', pb: 1, scrollSnapType: 'x proximity', '& > *': { scrollSnapAlign: 'start' } }}>{items.slice(0, 12).map(Card_)}</Box>
    </Box>); };

  return (
    <Box sx={{ width: '100%' }}>
      <PageHeader title="Explorar" subtitle="Sistemas, fichas e mapas feitos pela comunidade — grátis por enquanto" actions={<><Button startIcon={<Tune />} aria-expanded={rail} onClick={toggleRail} sx={rail ? { bgcolor: c.secondaryContainer, color: c.onSecondaryContainer } : undefined}>Filtros{filtered ? ` (${[q, scope !== 'all', sys].filter(Boolean).length + tags.length})` : ''}</Button>{!showShelves && <ViewToggle view={v} />}</>} />
      <Stack direction="row" spacing={1.5} sx={{ mb: 1, alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, height: 48, borderRadius: 7, bgcolor: c.surfaceContainerHigh, flex: 1 }}>
          <SearchIcon fontSize="small" /><InputBase fullWidth placeholder="Buscar por nome, etiqueta ou autor" value={q} onChange={(e) => set({ q: e.target.value || null, n: null })} inputProps={{ 'aria-label': 'buscar' }} />
        </Box>
      </Stack>
      <Tabs value={kind} onChange={(_, x) => setSp({ t: x }, { replace: true })} variant="scrollable" sx={{ mb: 2 }}>{KINDS.map(([k, l]) => <Tab key={k} value={k} label={`${l} · ${counts(k)}`} />)}</Tabs>
      <Box sx={{ display: 'flex', gap: 3, alignItems: 'flex-start' }}>
        {wide && rail ? facets : null}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {!wide && <Collapse in={rail} unmountOnExit><Box sx={{ mb: 2 }}>{facets}</Box></Collapse>}
          {filtered && <Stack direction="row" spacing={0.75} sx={{ mb: 2, flexWrap: 'wrap', rowGap: 0.75, alignItems: 'center' }}><Typography variant="body2" color="text.secondary">{list.length} resultado{list.length === 1 ? '' : 's'}</Typography>{tags.map((t) => <Chip key={t} size="small" label={t} color="primary" onDelete={() => toggleTag(t)} />)}{sys && <Chip size="small" label={systems.find((x) => x.id === sys)?.name} onDelete={() => set({ s: null })} />}</Stack>}
          {showShelves ? (
            all.length === 0 ? <EmptyState title="Nada publicado ainda" body="Publique um sistema, ficha ou mapa pela página Criar." /> : <>{shelf('systems', 'Sistemas')}{shelf('sheets', 'Fichas')}{shelf('maps', 'Mapas')}</>
          ) : list.length === 0 ? <EmptyState title="Nada encontrado" body={filtered ? 'Nada combina com esses filtros.' : 'Publique o seu pela página Criar — o botão “Publicar” fica no card.'} action={filtered ? <Button onClick={reset}>Limpar filtros</Button> : undefined} /> : (
            <>
              {v.mode === 'list' ? <DenseList items={v.items.slice(0, shown)} cols={v.cols} id={(i) => `${i.kind}-${i.id}`} to={(i) => link(i) || ''} onOpen={(i) => { if (!link(i)) importIt(i); }} primary={(i) => i.name} trailing={action} /> : grid(list.slice(0, shown))}
              {list.length > shown && <Box sx={{ textAlign: 'center', mt: 3 }}><Button variant="outlined" onClick={() => set({ n: String(shown + PAGE) })}>Mostrar mais ({list.length - shown})</Button></Box>}
            </>
          )}
        </Box>
      </Box>
      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        {gmTables.map((t) => <MenuItem key={t.id} selected={t.systemId === menu?.id} onClick={() => { if (menu) setTableSystem(t.id, menu.id); setMenu(null); nav(`/tables/${t.id}/settings`); }}>{t.name}</MenuItem>)}
      </Menu>
      <Snackbar open={!!toast} autoHideDuration={5000} onClose={() => setToast(null)} message={toast?.msg} action={toast?.to ? <Button size="small" onClick={() => { nav(toast.to!); setToast(null); }}>Abrir</Button> : undefined} />
    </Box>
  );
}
