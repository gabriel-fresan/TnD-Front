import { useEffect, useRef, useState } from 'react';
import { Box, IconButton, MenuItem, Paper, Tab, Tabs, TextField, Tooltip, Typography } from '@mui/material';
import Close from '@mui/icons-material/Close';
import { Table, can, chatConvId, findChannel, useApp } from '@td/core';
import { ChatThread } from '../../components/ChatThread';
import { Monogram } from '../../components/ui';
import { CharacterSheetBody } from '../characters/CharacterPage';
import { NotesList } from '../notes/NotesPage';
import { useM3 } from '../../theme';

/**
 * Gaveta do tampo da mesa: sobe de baixo do mapa com a ficha do seu personagem e as notas da mesa.
 * Arraste a borda de cima para mudar a altura.
 */
export function TableDrawer({ table, open, onClose }: { table: Table; open: boolean; onClose: () => void }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId), chars = useApp((s) => s.characters);
  const gm = can(table, meId, 'npcs.view');
  const mine = chars.filter((x) => x.tableId === table.id && (x.ownerId === meId || gm) && (x.kind === 'pc' || gm));
  const [tab, setTab] = useState(0);
  const [sel, setSel] = useState('');
  const [h, setH] = useState(() => { try { return Number(localStorage.getItem('td-drawer-h')) || 380; } catch { return 380; } });
  const box = useRef<HTMLDivElement>(null);
  const cur = mine.find((x) => x.id === sel) ?? mine.find((x) => x.ownerId === meId && x.kind === 'pc') ?? mine[0];
  useEffect(() => { try { localStorage.setItem('td-drawer-h', String(h)); } catch { /* sem armazenamento */ } }, [h]);

  const drag = (e: React.PointerEvent) => {
    const parent = box.current?.parentElement?.getBoundingClientRect(); if (!parent) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => setH(Math.round(Math.min(parent.height * 0.92, Math.max(200, parent.bottom - ev.clientY))));
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };

  return (
    <Paper ref={box} elevation={8} role="region" aria-label="gaveta da mesa" aria-hidden={!open} sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h, zIndex: 6, display: 'flex', flexDirection: 'column', borderRadius: '20px 20px 0 0', bgcolor: c.surfaceContainerLow, overflow: 'hidden', transform: open ? 'none' : 'translateY(105%)', visibility: open ? 'visible' : 'hidden', transition: 'transform .25s ease, visibility .25s', border: `1px solid ${c.outlineVariant}`, borderBottom: 'none' }}>
      <Box onPointerDown={drag} role="separator" aria-orientation="horizontal" aria-label="redimensionar gaveta" sx={{ height: 20, cursor: 'ns-resize', display: 'grid', placeItems: 'center', flexShrink: 0, touchAction: 'none' }}><Box sx={{ width: 40, height: 4, borderRadius: 2, bgcolor: c.outline, opacity: 0.6 }} /></Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, flexShrink: 0 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ minHeight: 40, flex: 1 }}><Tab label="Minha ficha" sx={{ minHeight: 40 }} /><Tab label="Notas" sx={{ minHeight: 40 }} /><Tab label="Chat" sx={{ minHeight: 40 }} /></Tabs>
        {tab === 0 && mine.length > 1 && <TextField select size="small" value={cur?.id ?? ''} onChange={(e) => setSel(e.target.value)} sx={{ minWidth: 200 }} aria-label="personagem">{mine.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}{x.kind !== 'pc' ? ` (${x.kind === 'npc' ? 'NPC' : 'monstro'})` : ''}</MenuItem>)}</TextField>}
        <Tooltip title="Fechar gaveta"><IconButton aria-label="fechar gaveta" onClick={onClose}><Close /></IconButton></Tooltip>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: tab === 2 ? 'hidden' : 'auto', px: 2, pb: 2, pt: 1 }}>
        {tab === 0 ? (cur ? (
          <Box sx={{ maxWidth: 1100, mx: 'auto' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}><Monogram seed={cur.id} label={cur.name} size={40} /><Typography variant="h6" sx={{ fontWeight: 400 }}>{cur.name}</Typography></Box>
            <CharacterSheetBody id={cur.id} />
          </Box>
        ) : <Typography color="text.secondary" sx={{ p: 2 }}>Você ainda não tem personagem nesta mesa. Crie um no canal de personagens.</Typography>)
          : tab === 1 ? <Box sx={{ maxWidth: 1100, mx: 'auto' }}><NotesList tableId={table.id} /></Box>
          : (() => { const ch = table.channels.find((x) => x.kind === 'chat'); return ch ? <ChatThread tableId={table.id} conversationId={chatConvId(table.id, ch)} height="100%" /> : <Typography color="text.secondary" sx={{ p: 2 }}>Esta mesa não tem canal de chat.</Typography>; })()}
      </Box>
    </Paper>
  );
}
