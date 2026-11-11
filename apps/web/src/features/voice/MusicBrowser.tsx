import { ReactNode, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, Divider, IconButton, InputBase, ListItemIcon, ListItemText, Menu, MenuItem, Slider, Stack, Tooltip, Typography } from '@mui/material';
import Search from '@mui/icons-material/Search';
import FilterList from '@mui/icons-material/FilterList';
import Close from '@mui/icons-material/Close';
import Add from '@mui/icons-material/Add';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Pause from '@mui/icons-material/Pause';
import SkipNext from '@mui/icons-material/SkipNext';
import SkipPrevious from '@mui/icons-material/SkipPrevious';
import Shuffle from '@mui/icons-material/Shuffle';
import Repeat from '@mui/icons-material/Repeat';
import RepeatOne from '@mui/icons-material/RepeatOne';
import VolumeUp from '@mui/icons-material/VolumeUp';
import Delete from '@mui/icons-material/DeleteOutline';
import QueueMusic from '@mui/icons-material/QueueMusic';
import PlaylistAdd from '@mui/icons-material/PlaylistAdd';
import PlaylistRemove from '@mui/icons-material/PlaylistRemove';
import Check from '@mui/icons-material/Check';
import Cloud from '@mui/icons-material/CloudOutlined';
import MusicNote from '@mui/icons-material/MusicNote';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ArrowUp from '@mui/icons-material/ArrowUpward';
import ArrowDown from '@mui/icons-material/ArrowDownward';
import Edit from '@mui/icons-material/EditOutlined';
import Save from '@mui/icons-material/SaveOutlined';
import { AmbientPreset, Playlist, Table, Track, can, userName, useApp } from '@td/core';
import { Col, DenseList, ViewToggle, useCollection } from '../../components/CollectionView';
import { useM3 } from '../../theme';
import { AMBIENT, delAudio, putAudio, putCover, readTags, useCover, useMusic } from './music';
import { Disc, fmt, hue } from './Disc';
import { askText } from '../../components/AskDialog';

type Org = 'all' | 'none' | 'some';   // organização: todas / sem playlist / em alguma playlist
const grad = (n: string, k = 0) => `linear-gradient(135deg, hsl(${hue(n)} ${60 - k}% 40%), hsl(${(hue(n) + 70) % 360} ${65 - k}% 55%))`;
const noDrag = { WebkitAppRegion: 'no-drag' } as const;

function ActBtn({ label, onClick, children }: { label: string; onClick: (e: React.MouseEvent<HTMLElement>) => void; children: ReactNode }) {
  return <Tooltip title={label}><IconButton size="small" aria-label={label} onClick={(e) => { e.stopPropagation(); onClick(e); }} sx={{ color: '#fff', bgcolor: 'rgba(0,0,0,.5)', '&:hover': { bgcolor: 'rgba(0,0,0,.72)' } }}>{children}</IconButton></Tooltip>;
}

/** Quadrado de uma faixa. O play só aparece ao passar o mouse; as ações também. */
function TrackTile({ t, memberOf, on, playing, ctl, inPlaylist, canLeft, canRight, onPlay, onQueue, onPlaylists, onRemove, onMove }: {
  t: Track; memberOf: Playlist[]; on: boolean; playing: boolean; ctl: boolean; inPlaylist: boolean; canLeft: boolean; canRight: boolean;
  onPlay: () => void; onQueue: () => void; onPlaylists: (el: HTMLElement) => void; onRemove: () => void; onMove: (d: -1 | 1) => void;
}) {
  const { c } = useM3(); const cv = useCover(t.id, t.cover); const amb = t.src.kind === 'ambient';
  return (
    <Box role="button" tabIndex={0} aria-label={`tocar ${t.name}`} onClick={onPlay} onKeyDown={(e) => e.key === 'Enter' && onPlay()}
      sx={{ position: 'relative', aspectRatio: '1', borderRadius: 4, overflow: 'hidden', cursor: ctl ? 'pointer' : 'default', color: '#fff', background: cv ? `center / cover url(${cv})` : grad(t.name), outline: on ? `3px solid ${c.primary}` : 'none', outlineOffset: 1,
        '& .hov': { opacity: 0, transition: 'opacity .15s' }, '&:hover .hov, &:focus-visible .hov, &:focus-within .hov': { opacity: 1 } }}>
      {/* identificação fixa: tipo e quantas playlists contêm a faixa */}
      <Box sx={{ position: 'absolute', top: 8, left: 8, display: 'flex', gap: 0.5, alignItems: 'center' }}>
        <Box sx={{ display: 'grid', placeItems: 'center', width: 22, height: 22, borderRadius: '50%', bgcolor: 'rgba(0,0,0,.4)' }}>{amb ? <Cloud sx={{ fontSize: 14 }} /> : <MusicNote sx={{ fontSize: 14 }} />}</Box>
        {on && <Chip size="small" label={playing ? 'tocando' : 'pausada'} sx={{ height: 20, fontSize: 11, bgcolor: c.primary, color: c.onPrimary }} />}
      </Box>
      <Tooltip title={memberOf.length ? `Em: ${memberOf.map((p) => p.name).join(', ')}` : 'Fora de playlists'}>
        <Box sx={{ position: 'absolute', right: 8, bottom: 8, display: 'flex', alignItems: 'center', gap: 0.25, px: 0.75, height: 20, borderRadius: 10, bgcolor: 'rgba(0,0,0,.45)', fontSize: 11, opacity: memberOf.length ? 1 : 0.7 }}><QueueMusic sx={{ fontSize: 13 }} />{memberOf.length || '—'}</Box>
      </Tooltip>
      <Box className="hov" sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', p: 1.25, background: 'linear-gradient(rgba(0,0,0,.25), transparent 40%, rgba(0,0,0,.78))' }}>
        <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
          <Box sx={{ width: 52, height: 52, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'rgba(0,0,0,.55)' }}>{on && playing ? <Pause sx={{ fontSize: 32 }} /> : <PlayArrow sx={{ fontSize: 36 }} />}</Box>
        </Box>
        <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2, position: 'relative' }} noWrap>{t.name}</Typography>
        <Typography variant="caption" sx={{ opacity: 0.85, position: 'relative', pr: 5 }} noWrap>{t.artist ?? (amb ? 'Ambiência' : '—')}{t.album ? ` · ${t.album}` : ''}</Typography>
        <Box sx={{ position: 'absolute', top: 6, right: 6, display: 'flex', gap: 0.5 }}>
          <ActBtn label="Adicionar à fila" onClick={onQueue}><PlaylistAdd fontSize="small" /></ActBtn>
          {ctl && <ActBtn label="Playlists…" onClick={(e) => onPlaylists(e.currentTarget)}><QueueMusic fontSize="small" /></ActBtn>}
          {ctl && <ActBtn label={inPlaylist ? 'Tirar da playlist' : 'Excluir da biblioteca'} onClick={onRemove}>{inPlaylist ? <PlaylistRemove fontSize="small" /> : <Delete fontSize="small" />}</ActBtn>}
        </Box>
        {inPlaylist && ctl && <Box sx={{ position: 'absolute', left: 6, top: 34, display: 'flex', gap: 0.5 }}>{canLeft && <ActBtn label="Mover para antes" onClick={() => onMove(-1)}><ChevronLeft fontSize="small" /></ActBtn>}{canRight && <ActBtn label="Mover para depois" onClick={() => onMove(1)}><ChevronRight fontSize="small" /></ActBtn>}</Box>}
      </Box>
    </Box>
  );
}

function PlaylistTile({ p, count, by, on, ctl, canLeft, canRight, onOpen, onPlay, onQueue, onMove, onRename, onDelete }: {
  p: Playlist; count: number; by: string; on: boolean; ctl: boolean; canLeft: boolean; canRight: boolean;
  onOpen: () => void; onPlay: () => void; onQueue: () => void; onMove: (d: -1 | 1) => void; onRename: () => void; onDelete: () => void;
}) {
  const { c } = useM3();
  return (
    <Box role="button" tabIndex={0} aria-label={`abrir playlist ${p.name}`} onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      sx={{ position: 'relative', aspectRatio: '1', borderRadius: 4, overflow: 'hidden', cursor: 'pointer', color: '#fff', background: grad(p.name, 25), outline: on ? `3px solid ${c.primary}` : 'none', outlineOffset: 1,
        '& .hov': { opacity: 0, transition: 'opacity .15s' }, '&:hover .hov, &:focus-visible .hov, &:focus-within .hov': { opacity: 1 } }}>
      <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><QueueMusic sx={{ fontSize: 46, opacity: 0.85 }} /></Box>
      <Box sx={{ position: 'absolute', left: 10, bottom: 8, right: 10 }}><Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{p.name}</Typography><Typography variant="caption" sx={{ opacity: 0.85 }} noWrap component="div">Playlist · {by} · {count}</Typography></Box>
      <Box className="hov" sx={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.38)' }}>
        <Box sx={{ position: 'absolute', top: 6, right: 6, display: 'flex', gap: 0.5 }}>
          <ActBtn label="Tocar playlist" onClick={onPlay}><PlayArrow fontSize="small" /></ActBtn>
          <ActBtn label="Adicionar à fila" onClick={onQueue}><PlaylistAdd fontSize="small" /></ActBtn>
        </Box>
        {ctl && <Box sx={{ position: 'absolute', top: 6, left: 6, display: 'flex', gap: 0.5 }}>
          {canLeft && <ActBtn label="Mover para antes" onClick={() => onMove(-1)}><ChevronLeft fontSize="small" /></ActBtn>}{canRight && <ActBtn label="Mover para depois" onClick={() => onMove(1)}><ChevronRight fontSize="small" /></ActBtn>}
        </Box>}
        {ctl && <Box sx={{ position: 'absolute', top: 40, right: 6, display: 'flex', gap: 0.5 }}><ActBtn label="Renomear" onClick={onRename}><Edit fontSize="small" /></ActBtn><ActBtn label="Excluir playlist" onClick={onDelete}><Delete fontSize="small" /></ActBtn></Box>}
      </Box>
    </Box>
  );
}

function QRow({ t, i, active, playing, ctl, last, onJump, onMove, onRemove }: { t: Track; i: number; active: boolean; playing: boolean; ctl: boolean; last: boolean; onJump: () => void; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  const { c } = useM3(); const cv = useCover(t.id, t.cover);
  return (
    <Box role="button" tabIndex={0} onClick={() => ctl && onJump()} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 0.75, borderRadius: 2, cursor: ctl ? 'pointer' : 'default', bgcolor: active ? c.secondaryContainer : 'transparent', '&:hover': { bgcolor: active ? c.secondaryContainer : c.surfaceContainerHigh }, '& .qa': { opacity: 0 }, '&:hover .qa, &:focus-within .qa': { opacity: 1 } }}>
      <Box sx={{ width: 36, height: 36, borderRadius: 2, flexShrink: 0, display: 'grid', placeItems: 'center', color: '#fff', background: cv ? `center / cover url(${cv})` : grad(t.name) }}>{active ? (playing ? <Pause fontSize="small" sx={{ filter: 'drop-shadow(0 0 3px #000)' }} /> : <PlayArrow fontSize="small" sx={{ filter: 'drop-shadow(0 0 3px #000)' }} />) : <Typography variant="caption" sx={{ textShadow: '0 0 3px #000' }}>{i + 1}</Typography>}</Box>
      <Box sx={{ minWidth: 0, flex: 1 }}><Typography variant="body2" noWrap sx={{ fontWeight: active ? 600 : 400 }}>{t.name}</Typography><Typography variant="caption" color="text.secondary" noWrap component="div">{t.artist ?? (t.src.kind === 'ambient' ? 'Ambiência' : '—')}</Typography></Box>
      {ctl && <Box className="qa" sx={{ display: 'flex', transition: 'opacity .15s' }}>
        <IconButton size="small" aria-label={`subir ${t.name} na fila`} disabled={i === 0} onClick={(e) => { e.stopPropagation(); onMove(-1); }}><ArrowUp fontSize="inherit" /></IconButton>
        <IconButton size="small" aria-label={`descer ${t.name} na fila`} disabled={last} onClick={(e) => { e.stopPropagation(); onMove(1); }}><ArrowDown fontSize="inherit" /></IconButton>
        <IconButton size="small" aria-label={`tirar ${t.name} da fila`} onClick={(e) => { e.stopPropagation(); onRemove(); }}><Close fontSize="inherit" /></IconButton>
      </Box>}
    </Box>
  );
}

function RowLead({ t }: { t: Track }) {
  const cv = useCover(t.id, t.cover);
  return <Box sx={{ width: 32, height: 32, borderRadius: 1.5, flexShrink: 0, display: 'grid', placeItems: 'center', color: '#fff', background: cv ? `center / cover url(${cv})` : grad(t.name) }}>{cv ? null : t.src.kind === 'ambient' ? <Cloud fontSize="small" /> : <MusicNote fontSize="small" />}</Box>;
}

const H = ({ children, count, action }: { children: ReactNode; count?: number; action?: ReactNode }) => (
  <Stack direction="row" sx={{ alignItems: 'center', mb: 1, mt: 0.5 }}><Typography variant="subtitle1" sx={{ fontWeight: 500, flex: 1 }}>{children}{count !== undefined && <Typography component="span" variant="body2" color="text.secondary"> · {count}</Typography>}</Typography>{action}</Stack>
);

/**
 * Seletor de músicas: biblioteca da mesa (faixas e sons, em quantas playlists ou em nenhuma) + playlists organizáveis,
 * fila de reprodução independente (avulsa, reordenável, salvável como playlist) e o player embaixo.
 */
export function MusicBrowser({ open, tableId, onClose }: { open: boolean; tableId: string; onClose: () => void }) {
  const { c } = useM3();
  const table = useApp((s) => s.tables.find((t) => t.id === tableId)) as Table; const users = useApp((s) => s.users); const meId = useApp((s) => s.meId); const st = useApp.getState();
  const ctl = can(table, meId, 'music.control'); const m = useMusic();
  const tracks = table.tracks ?? [], lists = table.playlists ?? [];
  const byId = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
  const memberOf = (id: string) => lists.filter((p) => p.trackIds.includes(id));
  const [q, setQ] = useState(''); const [type, setType] = useState<'all' | 'music' | 'ambient'>('all'); const [org, setOrg] = useState<Org>('all'); const [plF, setPlF] = useState('');
  const [fEl, setFEl] = useState<HTMLElement | null>(null); const [addEl, setAddEl] = useState<HTMLElement | null>(null); const [plEl, setPlEl] = useState<{ el: HTMLElement; id: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const active = lists.find((p) => p.id === plF);

  const matches = (t: Track) => (!q || `${t.name} ${t.artist ?? ''} ${t.album ?? ''}`.toLowerCase().includes(q.toLowerCase())) && (type === 'all' || (type === 'ambient') === (t.src.kind === 'ambient'));
  const libTracks = tracks.filter((t) => matches(t) && (org === 'all' || (org === 'none') === (memberOf(t.id).length === 0)));
  const plTracks = active ? active.trackIds.map((id) => byId.get(id)).filter((t): t is Track => !!t && matches(t)) : [];
  const shownPlaylists = lists.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()));
  const cols: Col<Track>[] = [
    { id: 'artist', label: 'Artista', value: (t) => t.artist ?? '—', sort: (a, b) => (a.artist ?? '').localeCompare(b.artist ?? ''), on: true },
    { id: 'album', label: 'Álbum', value: (t) => t.album ?? '—', sort: (a, b) => (a.album ?? '').localeCompare(b.album ?? '') },
    { id: 'type', label: 'Tipo', value: (t) => (t.src.kind === 'ambient' ? 'Ambiência' : 'Música'), sort: (a, b) => a.src.kind.localeCompare(b.src.kind), on: true },
    { id: 'pls', label: 'Playlists', value: (t) => memberOf(t.id).map((p) => p.name).join(', ') || 'Nenhuma', sort: (a, b) => memberOf(a.id).length - memberOf(b.id).length, on: true },
    { id: 'name', label: 'Nome', value: () => null, sort: (a, b) => a.name.localeCompare(b.name) },
  ];
  const v = useCollection('music-library', active ? plTracks : libTracks, cols, 'name');
  const shown = active ? plTracks : v.items;     // dentro de uma playlist vale a ordem dela (a ordenação só vale na biblioteca)
  const curT = m.queue[m.index]; const curCover = useCover(curT?.id, curT?.cover);
  const inQueue = (t: Track) => m.queue.some((x) => x.id === t.id);
  const plTracksOf = (p: Playlist) => p.trackIds.map((id) => byId.get(id)).filter((t): t is Track => !!t);

  const playTrack = (t: Track) => {
    if (!ctl) return;
    if (active) { const l = plTracksOf(active); void m.play(tableId, l, Math.max(0, l.findIndex((x) => x.id === t.id)), active.id); return; }
    const i = m.queue.findIndex((x) => x.id === t.id);
    if (i >= 0) void m.play(tableId, m.queue, i, m.source);                       // já está na fila: só pula para ela
    else if (m.queue.length && m.tableId === tableId) void m.play(tableId, [...m.queue, t], m.queue.length, null);   // junta à fila atual e toca
    else void m.play(tableId, [t], 0, null);
  };
  const playPlaylist = (p: Playlist) => { const l = plTracksOf(p); if (ctl && l.length) void m.play(tableId, l, 0, p.id); };
  const removeFromLibrary = (t: Track) => { if (!confirm(`Excluir “${t.name}” da biblioteca (e de todas as playlists)?`)) return; const i = m.queue.findIndex((x) => x.id === t.id); if (i >= 0 && m.tableId === tableId) m.dequeue(i); st.removeTrack(tableId, t.id); void delAudio(t.id).catch(() => undefined); };
  const newPlaylist = async (ids: string[] = [], name?: string) => { const n = name ?? await askText('Nova playlist', 'Nova playlist'); if (!n) return null; return st.addPlaylist(tableId, n, ids); };
  const delPlaylist = (p: Playlist) => { if (!confirm(`Excluir a playlist “${p.name}”? As músicas continuam na biblioteca.`)) return; if (plF === p.id) setPlF(''); st.deletePlaylist(tableId, p.id); };
  const rename = async (p: Playlist) => { const n = await askText('Renomear playlist', p.name); if (n) st.renamePlaylist(tableId, p.id, n); };
  const saveQueue = async () => { const n = await askText('Salvar a fila como playlist', curT ? `Fila · ${curT.name}` : 'Minha fila'); if (n) await newPlaylist(m.queue.map((t) => t.id), n); };

  const onFiles = async (fl: FileList | null) => {
    if (!fl) return;
    for (const f of Array.from(fl)) {
      const id = Math.random().toString(36).slice(2, 10); const base = f.name.replace(/\.[^.]+$/, ''); const [fa, ...rest] = base.split(' - ');
      const tags = await readTags(f);   // metadados do arquivo; sem tags, usa “Artista - Título” do nome
      try {
        await putAudio(id, f, { name: f.name, mime: f.type || 'audio/mpeg', tableId }); if (tags.cover) await putCover(id, tags.cover, tableId);
        st.addTrack(tableId, { id, name: tags.title ?? (rest.length ? rest.join(' - ') : base), artist: tags.artist ?? (rest.length ? fa : undefined), album: tags.album, cover: !!tags.cover || undefined, src: { kind: 'file' } }, plF || null);
      } catch { /* sem espaço */ }
    }
    if (file.current) file.current.value = '';
  };

  const grid = { display: 'grid', gap: 1.75, gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' } as const;
  const showPlaylists = !active && type === 'all' && org === 'all' && shownPlaylists.length > 0;
  const emptyLib = tracks.length === 0;

  return (
    <Dialog open={open} onClose={onClose} maxWidth={false} slotProps={{ backdrop: { sx: { bgcolor: 'rgba(0,0,0,.6)', backdropFilter: 'blur(3px)' } }, paper: { sx: { width: 'min(1500px, calc(100vw - 48px))', height: 'min(900px, calc(100vh - 48px))', m: 0, borderRadius: 6, bgcolor: c.surfaceContainerLow, display: 'flex', flexDirection: 'column', overflow: 'hidden', ...noDrag } } }}>
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', p: 2 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1.5 }}>
            <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 1, px: 2, height: 48, borderRadius: 7, bgcolor: c.surfaceContainerHigh }}>
              <Search fontSize="small" /><InputBase fullWidth placeholder="Buscar música, artista, álbum ou playlist" value={q} onChange={(e) => setQ(e.target.value)} inputProps={{ 'aria-label': 'buscar música' }} />
              <Tooltip title="Filtros"><IconButton size="small" aria-label="filtros" onClick={(e) => setFEl(e.currentTarget)} sx={{ color: type !== 'all' || org !== 'all' ? c.primary : undefined }}><FilterList /></IconButton></Tooltip>
            </Box>
            <ViewToggle view={v} />
            {ctl && <Tooltip title="Adicionar"><IconButton aria-label="adicionar música, som ou playlist" onClick={(e) => setAddEl(e.currentTarget)} sx={{ bgcolor: c.primaryContainer, color: c.onPrimaryContainer }}><Add /></IconButton></Tooltip>}
            <IconButton aria-label="fechar" onClick={onClose}><Close /></IconButton>
          </Stack>
          <Stack direction="row" spacing={0.75} sx={{ mb: 1, flexWrap: 'wrap', rowGap: 0.75, minHeight: 0 }}>
            {type !== 'all' && <Chip size="small" label={type === 'ambient' ? 'Ambiências' : 'Músicas'} onDelete={() => setType('all')} />}
            {org !== 'all' && <Chip size="small" label={org === 'none' ? 'Sem playlist' : 'Em alguma playlist'} onDelete={() => setOrg('all')} />}
          </Stack>
          {!ctl && <Alert severity="info" sx={{ mb: 1 }}>Você pode navegar, mas só quem tem “Controlar a música da chamada” toca e muda a fila.</Alert>}
          {m.error && <Alert severity="warning" sx={{ mb: 1 }}>{m.error}</Alert>}
          {/* padding extra: o contorno da faixa tocando e a sombra dos quadrados não podem ser cortados pelo fim do container */}
          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 1.25, m: -1.25 }}>
            {active && <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
              <Chip icon={<ChevronLeft />} label="Biblioteca" onClick={() => setPlF('')} clickable />
              <Typography variant="h6" sx={{ fontWeight: 500, flex: 1 }}>{active.name}<Typography component="span" variant="body2" color="text.secondary"> · {active.trackIds.length} faixa{active.trackIds.length === 1 ? '' : 's'} · {active.by ? userName(users, active.by) : userName(users, table.gmId)}</Typography></Typography>
              <Button size="small" startIcon={<PlayArrow />} disabled={!ctl || !active.trackIds.length} onClick={() => playPlaylist(active)}>Tocar</Button>
              <Button size="small" startIcon={<PlaylistAdd />} disabled={!ctl || !active.trackIds.length} onClick={() => m.enqueue(tableId, plTracksOf(active))}>Na fila</Button>
              {ctl && <><Button size="small" startIcon={<Edit />} onClick={() => rename(active)}>Renomear</Button><Button size="small" color="error" startIcon={<Delete />} onClick={() => delPlaylist(active)}>Excluir</Button></>}
            </Stack>}

            {showPlaylists && <Box sx={{ mb: 3 }}>
              <H count={lists.length} action={ctl ? <Button size="small" startIcon={<Add />} onClick={() => newPlaylist()}>Nova playlist</Button> : undefined}>Playlists</H>
              {v.mode === 'list'
                ? <DenseList items={shownPlaylists} cols={[{ id: 'by', label: 'Criador', value: (p) => (p.by ? userName(users, p.by) : userName(users, table.gmId)) }, { id: 'n', label: 'Faixas', value: (p) => p.trackIds.length }]} id={(p) => p.id} primary={(p) => p.name} lead={() => <Box sx={{ width: 32, height: 32, borderRadius: 1.5, display: 'grid', placeItems: 'center', bgcolor: c.tertiaryContainer, color: c.onTertiaryContainer }}><QueueMusic fontSize="small" /></Box>} onOpen={(p) => setPlF(p.id)}
                    trailing={(p) => <Stack direction="row"><IconButton size="small" aria-label={`tocar ${p.name}`} disabled={!ctl} onClick={() => playPlaylist(p)}><PlayArrow fontSize="small" /></IconButton>{ctl && <><IconButton size="small" aria-label={`subir ${p.name}`} onClick={() => st.movePlaylist(tableId, p.id, -1)}><ArrowUp fontSize="small" /></IconButton><IconButton size="small" aria-label={`descer ${p.name}`} onClick={() => st.movePlaylist(tableId, p.id, 1)}><ArrowDown fontSize="small" /></IconButton></>}</Stack>} />
                : <Box sx={grid}>{shownPlaylists.map((p) => { const i = lists.findIndex((x) => x.id === p.id); return (
                    <PlaylistTile key={p.id} p={p} count={p.trackIds.length} by={p.by ? userName(users, p.by) : userName(users, table.gmId)} on={m.source === p.id && m.queue.length > 0} ctl={ctl} canLeft={i > 0} canRight={i < lists.length - 1}
                      onOpen={() => setPlF(p.id)} onPlay={() => playPlaylist(p)} onQueue={() => m.enqueue(tableId, plTracksOf(p))} onMove={(d) => st.movePlaylist(tableId, p.id, d)} onRename={() => rename(p)} onDelete={() => delPlaylist(p)} />); })}</Box>}
              {showPlaylists && <Divider sx={{ mt: 3 }} />}
            </Box>}

            {!active && <H count={libTracks.length}>Músicas e sons</H>}
            {shown.length === 0
              ? <Typography color="text.secondary" sx={{ p: 4, textAlign: 'center' }}>{emptyLib ? (ctl ? 'A biblioteca está vazia. Use “+” para adicionar músicas, sons ou ambiências — elas não precisam estar numa playlist.' : 'Esta mesa ainda não tem músicas.') : active && !active.trackIds.length ? 'Playlist vazia. Em qualquer música, passe o mouse e use o botão de playlists.' : 'Nada combina com a busca ou os filtros.'}</Typography>
              : v.mode === 'list'
                ? <DenseList items={shown} cols={v.cols} id={(t) => t.id} primary={(t) => t.name} lead={(t) => <RowLead t={t} />} onOpen={playTrack}
                    trailing={(t) => <Stack direction="row"><IconButton size="small" aria-label={`adicionar ${t.name} à fila`} onClick={() => m.enqueue(tableId, [t])}><PlaylistAdd fontSize="small" /></IconButton>{ctl && <IconButton size="small" aria-label={`playlists de ${t.name}`} onClick={(e) => setPlEl({ el: e.currentTarget, id: t.id })}><QueueMusic fontSize="small" /></IconButton>}{ctl && <IconButton size="small" aria-label={active ? `tirar ${t.name} da playlist` : `excluir ${t.name}`} onClick={() => (active ? st.removeFromPlaylist(tableId, active.id, t.id) : removeFromLibrary(t))}>{active ? <PlaylistRemove fontSize="small" /> : <Delete fontSize="small" />}</IconButton>}</Stack>} />
                : <Box sx={grid}>{shown.map((t, i) => (
                    <TrackTile key={t.id} t={t} memberOf={memberOf(t.id)} on={curT?.id === t.id} playing={m.playing} ctl={ctl} inPlaylist={!!active} canLeft={i > 0} canRight={i < shown.length - 1}
                      onPlay={() => playTrack(t)} onQueue={() => m.enqueue(tableId, [t])} onPlaylists={(el) => setPlEl({ el, id: t.id })}
                      onRemove={() => (active ? st.removeFromPlaylist(tableId, active.id, t.id) : removeFromLibrary(t))} onMove={(d) => active && st.moveInPlaylist(tableId, active.id, t.id, d)} />))}</Box>}
          </Box>
        </Box>

        <Box component="aside" aria-label="fila de reprodução" sx={{ width: 300, flexShrink: 0, display: { xs: 'none', md: 'flex' }, flexDirection: 'column', borderLeft: `1px solid ${c.outlineVariant}`, bgcolor: c.surfaceContainer }}>
          <Box sx={{ p: 2, pb: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 500 }}>Fila de reprodução</Typography>
            <Typography variant="caption" color="text.secondary">{m.queue.length ? `${m.queue.length} faixa${m.queue.length === 1 ? '' : 's'} · ${m.source ? `de “${lists.find((p) => p.id === m.source)?.name ?? 'playlist'}”` : 'fila avulsa'}` : 'Vazia'}</Typography>
            {ctl && <Stack direction="row" spacing={0.5} sx={{ mt: 1 }}><Button size="small" startIcon={<Save />} disabled={!m.queue.length} onClick={saveQueue}>Salvar como playlist</Button><Button size="small" color="inherit" disabled={!m.queue.length} onClick={m.clearQueue}>Limpar</Button></Stack>}
          </Box>
          <Box sx={{ flex: 1, overflowY: 'auto', px: 1, pb: 1 }}>
            {m.queue.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ p: 1.5 }}>A fila pode juntar músicas e sons de qualquer lugar. Passe o mouse sobre uma faixa e use <PlaylistAdd sx={{ fontSize: 16, verticalAlign: 'text-bottom' }} /> para enfileirar.</Typography>}
            {m.queue.map((t, i) => <QRow key={t.id} t={t} i={i} active={i === m.index} playing={m.playing} ctl={ctl} last={i === m.queue.length - 1} onJump={() => void m.play(tableId, m.queue, i, m.source)} onMove={(d) => m.moveQueue(i, d)} onRemove={() => m.dequeue(i)} />)}
          </Box>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 3, py: 1.25, borderTop: `1px solid ${c.outlineVariant}`, bgcolor: c.secondaryContainer, color: c.onSecondaryContainer }}>
        <Box sx={{ width: { xs: 120, md: 240 }, minWidth: 0 }}><Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>{curT?.name ?? 'Nada tocando'}</Typography><Typography variant="caption" noWrap component="div" sx={{ opacity: 0.8 }}>{curT?.artist ?? (curT?.src.kind === 'ambient' ? 'Ambiência' : '')}{curT?.album ? ` · ${curT.album}` : ''}</Typography></Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" sx={{ justifyContent: 'center', alignItems: 'center' }}>
            <IconButton size="small" aria-label="repetir" disabled={!ctl} onClick={m.cycleRepeat} sx={{ color: m.repeat !== 'off' ? c.primary : 'inherit' }}>{m.repeat === 'one' ? <RepeatOne fontSize="small" /> : <Repeat fontSize="small" />}</IconButton>
            <IconButton aria-label="faixa anterior" disabled={!ctl || !curT} onClick={m.prev} sx={{ color: 'inherit' }}><SkipPrevious /></IconButton>
            <IconButton aria-label={m.playing ? 'pausar' : 'tocar'} disabled={!ctl || !curT} onClick={m.toggle} sx={{ color: 'inherit' }}>{m.playing ? <Pause fontSize="large" /> : <PlayArrow fontSize="large" />}</IconButton>
            <IconButton aria-label="próxima faixa" disabled={!ctl || !curT} onClick={m.next} sx={{ color: 'inherit' }}><SkipNext /></IconButton>
            <IconButton size="small" aria-label="aleatório" aria-pressed={m.shuffle} disabled={!ctl} onClick={() => m.setShuffle(!m.shuffle)} sx={{ color: m.shuffle ? c.primary : 'inherit' }}><Shuffle fontSize="small" /></IconButton>
          </Stack>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="caption" sx={{ width: 36, textAlign: 'right' }}>{fmt(m.position)}</Typography><Slider size="small" min={0} max={m.duration || 1} value={curT?.src.kind === 'file' ? Math.min(m.position, m.duration || 1) : 0} disabled={!ctl || curT?.src.kind !== 'file'} onChange={(_, x) => m.seek(x as number)} aria-label="posição" sx={{ color: 'inherit', py: 0.5 }} /><Typography variant="caption" sx={{ width: 36 }}>{curT?.src.kind === 'file' ? fmt(m.duration) : '∞'}</Typography></Stack>
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', width: { xs: 90, md: 170 } }}><VolumeUp fontSize="small" /><Slider size="small" min={0} max={1} step={0.05} value={m.volume} onChange={(_, x) => m.setVolume(x as number)} aria-label="volume da música" sx={{ color: 'inherit' }} /></Stack>
        <Disc name={curT?.name} ambient={curT?.src.kind === 'ambient'} playing={m.playing} size={56} cover={curCover} />
      </Box>

      <Menu anchorEl={fEl} open={!!fEl} onClose={() => setFEl(null)}>
        <MenuItem dense disabled sx={{ opacity: '1 !important', fontSize: 12, color: 'text.secondary' }}>Tipo</MenuItem>
        {([['all', 'Tudo'], ['music', 'Músicas'], ['ambient', 'Ambiências']] as const).map(([k, l]) => <MenuItem key={k} dense selected={type === k} onClick={() => setType(k)}>{l}</MenuItem>)}
        <Divider />
        <MenuItem dense disabled sx={{ opacity: '1 !important', fontSize: 12, color: 'text.secondary' }}>Organização</MenuItem>
        {([['all', 'Todas'], ['none', 'Sem playlist'], ['some', 'Em alguma playlist']] as const).map(([k, l]) => <MenuItem key={k} dense selected={org === k} onClick={() => { setOrg(k); setPlF(''); }}>{l}</MenuItem>)}
      </Menu>
      <Menu anchorEl={addEl} open={!!addEl} onClose={() => setAddEl(null)}>
        <MenuItem dense onClick={() => { setAddEl(null); setTimeout(() => file.current?.click(), 0); }}><ListItemText primary="Adicionar músicas…" secondary={active ? `entram também em “${active.name}”` : 'vão para a biblioteca, sem playlist'} /></MenuItem>
        <MenuItem dense onClick={() => { setAddEl(null); newPlaylist(); }}>Nova playlist vazia…</MenuItem>
        <MenuItem dense disabled={!m.queue.length} onClick={() => { setAddEl(null); saveQueue(); }}>Nova playlist a partir da fila…</MenuItem>
        <Divider />
        <MenuItem dense disabled sx={{ opacity: '1 !important', fontSize: 12, color: 'text.secondary' }}>Ambiência (som gerado, sem arquivo)</MenuItem>
        {(Object.keys(AMBIENT) as AmbientPreset[]).map((k) => <MenuItem key={k} dense onClick={() => { st.addTrack(tableId, { name: AMBIENT[k], artist: 'Ambiência', src: { kind: 'ambient', preset: k } }, plF || null); setAddEl(null); }}>{AMBIENT[k]}</MenuItem>)}
      </Menu>
      <Menu anchorEl={plEl?.el} open={!!plEl} onClose={() => setPlEl(null)}>
        <MenuItem dense disabled sx={{ opacity: '1 !important', fontSize: 12, color: 'text.secondary' }}>Playlists desta faixa</MenuItem>
        {lists.map((p) => { const has = !!plEl && p.trackIds.includes(plEl.id); return (
          <MenuItem key={p.id} dense onClick={() => { if (!plEl) return; if (has) st.removeFromPlaylist(tableId, p.id, plEl.id); else st.addToPlaylist(tableId, p.id, [plEl.id]); }}>
            <ListItemIcon>{has ? <Check fontSize="small" /> : null}</ListItemIcon><ListItemText>{p.name}</ListItemText>
          </MenuItem>); })}
        <Divider />
        <MenuItem dense onClick={() => { const id = plEl?.id; setPlEl(null); if (id) newPlaylist([id]); }}>Nova playlist com esta faixa…</MenuItem>
      </Menu>
      <input ref={file} type="file" accept="audio/*" multiple hidden aria-label="arquivos de música" onChange={(e) => void onFiles(e.target.files)} />
    </Dialog>
  );
}
