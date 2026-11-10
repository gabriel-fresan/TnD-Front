import { useState } from 'react';
import { Box, ButtonBase, Divider, IconButton, Paper, Tooltip, Typography } from '@mui/material';
import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import { AssetPreset, Table, System, can, useApp, useMapStore } from '@td/core';
import { AssetDialog } from '../../components/Assets';
import { useM3 } from '../../theme';

/** Barra de acesso rápido: recursos da mesa (o mestre adiciona) + presets do sistema. */
export function Hotbar({ table, system }: { table?: Table; system?: System }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId), addAsset = useApp((s) => s.addAsset), removeAsset = useApp((s) => s.removeAsset);
  const armed = useMapStore((s) => s.armed), arm = useMapStore((s) => s.arm);
  const [open, setOpen] = useState(false);
  const canEdit = table ? can(table, meId, 'map.edit') : true, canTokens = table ? can(table, meId, 'map.tokens') : true;
  const slot = (a: AssetPreset, removable: boolean) => {
    const allowed = a.kind === 'token' ? canTokens : canEdit;
    const on = armed?.id === a.id;
    return (
      <Tooltip key={a.id} title={`${a.name}${allowed ? '' : ' (sem permissão)'}`}>
        <Box sx={{ position: 'relative', flexShrink: 0, '&:hover .rm': { opacity: 1 } }}>
          <ButtonBase draggable={allowed} aria-pressed={on} aria-label={`usar ${a.name}`} disabled={!allowed}
            onDragStart={(e) => { e.dataTransfer.setData('application/x-td-asset', JSON.stringify(a)); e.dataTransfer.effectAllowed = 'copy'; }}
            onClick={() => arm(on ? null : a)}
            sx={{ width: 48, height: 48, borderRadius: 1.5, bgcolor: on ? c.primaryContainer : c.surfaceContainerHighest, outline: on ? `2px solid ${c.primary}` : 'none', opacity: allowed ? 1 : 0.4 }}>
            <Box component="img" src={a.uri} alt="" draggable={false} sx={{ width: 40, height: 40, objectFit: 'contain' }} />
          </ButtonBase>
          {removable && !!table && canEdit && <IconButton className="rm" size="small" aria-label={`remover ${a.name} da barra`} onClick={() => { table && removeAsset({ kind: 'table', id: table.id }, a.id); if (on) arm(null); }}
            sx={{ position: 'absolute', top: -8, right: -8, width: 18, height: 18, opacity: 0, bgcolor: c.surfaceContainerHigh, '&:hover': { bgcolor: c.errorContainer } }}><Close sx={{ fontSize: 12 }} /></IconButton>}
        </Box>
      </Tooltip>
    );
  };
  const sys = system?.assets ?? [];
  return (
    <>
      <Paper elevation={3} sx={{ position: 'absolute', bottom: { xs: 8, sm: 12 }, left: '50%', transform: 'translateX(-50%)', maxWidth: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 320px)' }, display: 'flex', alignItems: 'center', gap: 1, p: 1, bgcolor: c.surfaceContainerHigh }} aria-label="barra rápida">
        <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto', py: 1, px: 0.5 }}>
          {(table?.assets ?? []).map((a) => slot(a, true))}
          {table && canEdit && <Tooltip title="Adicionar à barra"><IconButton aria-label="adicionar à barra" onClick={() => setOpen(true)} sx={{ width: 48, height: 48, borderRadius: 1.5, border: `1.5px dashed ${c.outline}` }}><Add /></IconButton></Tooltip>}
          {(table?.assets ?? []).length + (table && canEdit ? 1 : 0) > 0 && sys.length > 0 && <Divider orientation="vertical" flexItem />}
          {sys.map((a) => slot(a, false))}
        </Box>
      </Paper>
      {armed && <Typography variant="caption" sx={{ position: 'absolute', bottom: { xs: 150, sm: 100 }, left: '50%', transform: 'translateX(-50%)', px: 1.5, py: 0.5, borderRadius: 1, bgcolor: c.inverseSurface, color: c.inverseOnSurface }}>Clique ou arraste no mapa para colocar {armed.name} · Esc cancela</Typography>}
      <AssetDialog open={open} onClose={() => setOpen(false)} onAdd={(a) => table && addAsset({ kind: 'table', id: table.id }, a)} />
    </>
  );
}
