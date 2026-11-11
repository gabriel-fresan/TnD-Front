import { useState } from 'react';
import { Box, IconButton, Slider, Stack, Tooltip, Typography } from '@mui/material';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Pause from '@mui/icons-material/Pause';
import SkipNext from '@mui/icons-material/SkipNext';
import SkipPrevious from '@mui/icons-material/SkipPrevious';
import Shuffle from '@mui/icons-material/Shuffle';
import Repeat from '@mui/icons-material/Repeat';
import RepeatOne from '@mui/icons-material/RepeatOne';
import Menu_ from '@mui/icons-material/QueueMusic';
import { Table, can, useApp } from '@td/core';
import { useM3 } from '../../theme';
import { useCover, useMusic } from './music';
import { Disc } from './Disc';
import { MusicBrowser } from './MusicBrowser';

/** Barra do player (abaixo do soundpad): menu → seletor/fila em tela cheia, posição, controles e capa girando. */
export function PlayerBar({ tableId }: { tableId: string }) {
  const { c } = useM3();
  const table = useApp((s) => s.tables.find((t) => t.id === tableId)) as Table; const meId = useApp((s) => s.meId);
  const ctl = can(table, meId, 'music.control'); const m = useMusic(); const [open, setOpen] = useState(false);
  const lists = table.playlists ?? []; const mine = m.tableId === tableId && m.queue.length > 0; const cur = mine ? m.queue[m.index] : undefined; const curCover = useCover(cur?.id, cur?.cover);
  const start = () => { const lib = table.tracks ?? []; const pl = lists.find((p) => p.trackIds.length); const l = pl ? pl.trackIds.map((id) => lib.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x) : lib; if (!l.length) setOpen(true); else void m.play(tableId, l, 0, pl?.id ?? null); };
  const dis = !ctl;
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, py: 0.75, borderTop: `1px solid ${c.outlineVariant}`, bgcolor: c.secondaryContainer, color: c.onSecondaryContainer }}>
        <Tooltip title="Músicas e fila"><IconButton aria-label="abrir seletor de músicas e fila" onClick={() => setOpen(true)} sx={{ color: 'inherit' }}><Menu_ /></IconButton></Tooltip>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="caption" noWrap component="div" sx={{ opacity: 0.8, lineHeight: 1.2 }}>{cur?.name ?? (ctl ? 'Nada tocando' : 'Sem permissão para controlar')}</Typography>
          <Slider size="small" min={0} max={m.duration || 1} value={cur?.src.kind === 'file' ? Math.min(m.position, m.duration || 1) : 0} disabled={dis || cur?.src.kind !== 'file'} onChange={(_, v) => m.seek(v as number)} aria-label="posição da música" sx={{ color: 'inherit', py: 0.5, display: 'block' }} />
          <Stack direction="row" sx={{ justifyContent: 'center', alignItems: 'center' }}>
            <IconButton size="small" aria-label="repetir" disabled={dis} onClick={m.cycleRepeat} sx={{ color: m.repeat !== 'off' ? c.primary : 'inherit' }}>{m.repeat === 'one' ? <RepeatOne fontSize="small" /> : <Repeat fontSize="small" />}</IconButton>
            <IconButton size="small" aria-label="faixa anterior" disabled={dis || !mine} onClick={m.prev} sx={{ color: 'inherit' }}><SkipPrevious /></IconButton>
            <IconButton aria-label={m.playing ? 'pausar' : 'tocar'} disabled={dis} onClick={() => (mine ? m.toggle() : start())} sx={{ color: 'inherit' }}>{m.playing ? <Pause /> : <PlayArrow />}</IconButton>
            <IconButton size="small" aria-label="próxima faixa" disabled={dis || !mine} onClick={m.next} sx={{ color: 'inherit' }}><SkipNext /></IconButton>
            <IconButton size="small" aria-label="aleatório" aria-pressed={m.shuffle} disabled={dis} onClick={() => m.setShuffle(!m.shuffle)} sx={{ color: m.shuffle ? c.primary : 'inherit' }}><Shuffle fontSize="small" /></IconButton>
          </Stack>
        </Box>
        <Disc name={cur?.name} ambient={cur?.src.kind === 'ambient'} playing={m.playing} size={52} cover={curCover} />
      </Box>
      <MusicBrowser open={open} tableId={tableId} onClose={() => setOpen(false)} />
    </>
  );
}
