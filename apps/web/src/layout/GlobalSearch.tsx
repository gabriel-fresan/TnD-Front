import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, ClickAwayListener, InputBase, List, ListItemButton, ListItemText, Paper, Popper, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { isMember, useApp } from '@td/core';
import { useM3 } from '../theme';
import { desktop } from './WindowControls';

interface Hit { id: string; group: string; title: string; sub?: string; to: string; }

export function GlobalSearch() {
  const nav = useNavigate();
  const { c } = useM3();
  const [q, setQ] = useState('');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const tables = useApp((s) => s.tables), systems = useApp((s) => s.systems), pages = useApp((s) => s.pages),
    chars = useApp((s) => s.characters), notes = useApp((s) => s.notes), meId = useApp((s) => s.meId);
  const hits = useMemo<Hit[]>(() => {
    const n = q.trim().toLowerCase(); if (n.length < 2) return [];
    const has = (s: string) => s.toLowerCase().includes(n);
    const mine = tables.filter((t) => isMember(t, meId));
    const out: Hit[] = [];
    mine.filter((t) => has(t.name)).forEach((t) => out.push({ id: t.id, group: 'Mesas', title: t.name, to: `/tables/${t.id}/session` }));
    systems.filter((s) => s.published && has(s.name)).forEach((s) => out.push({ id: s.id, group: 'Sistemas', title: s.name, to: `/systems/${s.id}` }));
    pages.filter((p) => p.status === 'published' && (has(p.title) || has(p.body))).slice(0, 6).forEach((p) => out.push({
      id: p.id, group: 'Wiki', title: p.title, sub: p.scope.kind === 'table' ? tables.find((t) => t.id === p.scope.id)?.name : systems.find((s) => s.id === p.scope.id)?.name,
      to: p.scope.kind === 'table' ? `/tables/${p.scope.id}/wiki?page=${p.id}` : `/systems/${p.scope.id}?page=${p.id}` }));
    chars.filter((x) => x.ownerId === meId && has(x.name)).forEach((x) => out.push({ id: x.id, group: 'Personagens', title: x.name, to: `/characters/${x.id}` }));
    notes.filter((x) => x.ownerId === meId && (has(x.title) || has(x.body))).forEach((x) => out.push({ id: x.id, group: 'Notas', title: x.title, to: '/notes' }));
    return out.slice(0, 12);
  }, [q, tables, systems, pages, chars, notes, meId]);
  const go = (to: string) => { nav(to); setQ(''); };
  return (
    <ClickAwayListener onClickAway={() => setQ('')}>
      <Box ref={setAnchor} sx={{ flex: 1, maxWidth: 560, mx: 'auto' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, height: 48, borderRadius: 3, bgcolor: desktop() ? 'background.default' : c.surfaceContainerHigh }}>
          <SearchIcon fontSize="small" color="action" />
          <InputBase fullWidth placeholder="Buscar mesas, wikis, personagens…" value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) go(hits[0].to); if (e.key === 'Escape') setQ(''); }} inputProps={{ 'aria-label': 'buscar' }} />
        </Box>
        <Popper open={hits.length > 0 || q.trim().length > 1} anchorEl={anchor} placement="bottom-start" sx={{ zIndex: 1300, width: anchor?.clientWidth }}>
          <Paper elevation={3} sx={{ mt: 0.5, borderRadius: 3, bgcolor: c.surfaceContainer, maxHeight: 360, overflow: 'auto' }}>
            {hits.length === 0 ? <Typography sx={{ p: 2 }} color="text.secondary">Nada encontrado.</Typography> : (
              <List dense>{hits.map((h, i) => (
                <ListItemButton key={h.group + h.id} onClick={() => go(h.to)}>
                  <ListItemText primary={h.title} secondary={h.sub} />
                  {(i === 0 || hits[i - 1].group !== h.group) && <Typography variant="overline" color="text.secondary">{h.group}</Typography>}
                </ListItemButton>))}
              </List>)}
          </Paper>
        </Popper>
      </Box>
    </ClickAwayListener>
  );
}
