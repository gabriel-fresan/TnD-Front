import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, ListItemText, Menu, MenuItem, TextField, Tooltip } from '@mui/material';
import MapsHome from '@mui/icons-material/MapOutlined';
import { Channel, Table, can, channelCan, channelKey, useApp } from '@td/core';
import { MapWorkbench } from './MapWorkbench';

/** Salvar o mapa atual na biblioteca ou carregar um mapa salvo (substitui o conteúdo). */
export function LibraryMapMenu({ mapKey, canEdit, systemId }: { mapKey: string; canEdit: boolean; systemId: string | null }) {
  const meId = useApp((s) => s.meId), saved = useApp((s) => s.savedMaps);
  const { createLibraryMap, importLibraryMap } = useApp.getState();
  const mine = saved.filter((m) => m.ownerId === meId);
  const [el, setEl] = useState<HTMLElement | null>(null); const [name, setName] = useState<string | null>(null);
  return (
    <>
      <Tooltip title="Biblioteca de mapas"><IconButton aria-label="biblioteca de mapas" onClick={(e) => setEl(e.currentTarget)}><MapsHome /></IconButton></Tooltip>
      <Menu anchorEl={el} open={!!el} onClose={() => setEl(null)}>
        <MenuItem onClick={() => { setEl(null); setName(''); }}>Salvar este mapa na biblioteca…</MenuItem>
        <Divider />
        {mine.length === 0 && <MenuItem disabled><ListItemText secondary="Nenhum mapa salvo (Criar → Mapas)" /></MenuItem>}
        {mine.map((m) => <MenuItem key={m.id} disabled={!canEdit} onClick={() => { setEl(null); if (confirm(`Carregar “${m.name}” e substituir o mapa atual?`)) importLibraryMap(m.id, mapKey); }}>Carregar: {m.name}</MenuItem>)}
      </Menu>
      <Dialog open={name !== null} onClose={() => setName(null)} fullWidth maxWidth="xs">
        <DialogTitle>Salvar na biblioteca</DialogTitle>
        <DialogContent sx={{ pt: '8px !important' }}><TextField autoFocus fullWidth label="Nome do mapa" value={name ?? ''} onChange={(e) => setName(e.target.value)} /></DialogContent>
        <DialogActions><Button onClick={() => setName(null)}>Cancelar</Button><Button variant="contained" disabled={!name?.trim()} onClick={() => { createLibraryMap(name!.trim(), systemId, mapKey); setName(null); }}>Salvar</Button></DialogActions>
      </Dialog>
    </>
  );
}

export function SessionPanel({ table, channel }: { table: Table; channel: Channel }) {
  const mapId = channelKey(table.id, channel.id);
  const meId = useApp((s) => s.meId), systems = useApp((s) => s.systems);
  const system = systems.find((s) => s.id === table.systemId);
  const write = channelCan(table, meId, channel, 'write');
  const canTokens = write && can(table, meId, 'map.tokens'), canEdit = write && can(table, meId, 'map.edit');
  return <MapWorkbench mapId={mapId} canTokens={canTokens} canEdit={canEdit} table={table} system={system} toolbarExtra={<LibraryMapMenu mapKey={mapId} canEdit={canEdit} systemId={table.systemId} />} />;
}
