import { useEffect, useRef, useState } from 'react';
import { Box, Button, FormControlLabel, Switch, IconButton, Paper, Popover, Slider, Stack, Tab, Tabs, ToggleButton, ToggleButtonGroup, Tooltip, Typography, useMediaQuery } from '@mui/material';
import Casino from '@mui/icons-material/CasinoOutlined';
import Close from '@mui/icons-material/Close';
import NearMe from '@mui/icons-material/NearMeOutlined';
import Edit from '@mui/icons-material/Edit';
import Brush from '@mui/icons-material/BrushOutlined';
import Fullscreen from '@mui/icons-material/Fullscreen';
import FullscreenExit from '@mui/icons-material/FullscreenExit';
import AutoFixOff from '@mui/icons-material/AutoFixOff';
import ImageIcon from '@mui/icons-material/AddPhotoAlternateOutlined';
import Wallpaper from '@mui/icons-material/WallpaperOutlined';
import Delete from '@mui/icons-material/DeleteOutline';
import GridOn from '@mui/icons-material/GridOn';
import Tune from '@mui/icons-material/Tune';
import ContentCopy from '@mui/icons-material/ContentCopyOutlined';
import { TableDrawer } from './TableDrawer';
import { VoiceTab } from './VoiceTab';
import Inventory from '@mui/icons-material/Inventory2Outlined';
import { System, Table, Tool, can, normMap, useApp, useMapStore } from '@td/core';
import { MapCanvas, readImage } from './MapCanvas';
import { DicePanel } from './DicePanel';
import { Hotbar } from './Hotbar';
import { ColorPicker } from '../../components/ColorPicker';
import { useM3 } from '../../theme';
import { useImmersive } from '../../immersive';

const PEN_COLORS = ['#B3261E', '#1E5AA8', '#2E7D4F', '#B8860B', '#7B3FA0', '#000000', '#FFFFFF'];

export function MapWorkbench({ mapId, canTokens, canEdit, table, system, toolbarExtra, fill }: { mapId: string; canTokens: boolean; canEdit: boolean; table?: Table; system?: System; toolbarExtra?: React.ReactNode; fill?: boolean }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId);
  const { tool, setTool, addImage, clear, arm, pen, setPen, selected, setBg, removeItem, updateItem, updateShape, duplicate, select } = { ...useMapStore(), setBg: useMapStore.getState().setBg };
  const raw = useMapStore((s) => s.maps[mapId]); const map = normMap(raw);
  const file = useRef<HTMLInputElement>(null), bgFile = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState(0);
  const [bgAnchor, setBgAnchor] = useState<HTMLElement | null>(null);
  const [drawer, setDrawer] = useState(false);
  // tela estreita (celular no navegador): o painel de dados/voz começa fechado e abre por cima do mapa, sem cobrir as ferramentas
  const compact = useMediaQuery('(max-width:599.95px)');
  const [panel, setPanel] = useState<boolean | null>(null); const panelOpen = !!table && (panel ?? !compact);
  const immersive = useImmersive((s) => s.on), setImmersive = useImmersive((s) => s.set);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { arm(null); if (useImmersive.getState().on) setImmersive(false); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [arm, setImmersive]);
  useEffect(() => () => useImmersive.getState().set(false), []);          // sair do mapa sai do modo imersivo
  const onFile = async (f?: File) => { if (f) addImage(mapId, await readImage(f)); if (file.current) file.current.value = ''; };
  const onBgFile = async (f?: File) => { if (f) setBg(mapId, { image: await readImage(f, 2000) }); if (bgFile.current) bgFile.current.value = ''; };
  const T = ({ v, label, icon, ok }: { v: Tool; label: string; icon: React.ReactNode; ok: boolean }) => (
    <Tooltip title={ok ? label : `${label} (sem permissão)`}><span><IconButton aria-label={label} aria-pressed={tool === v} disabled={!ok} onClick={() => setTool(v)} sx={tool === v ? { bgcolor: c.secondaryContainer, color: c.onSecondaryContainer } : undefined}>{icon}</IconButton></span></Tooltip>
  );
  const selItem = selected ? (selected.kind === 'token' ? map.tokens.find((t) => t.id === selected.id) : selected.kind === 'image' ? map.images.find((i) => i.id === selected.id) : undefined) : undefined;
  const selShape = selected && (selected.kind === 'stroke' || selected.kind === 'wall') ? (selected.kind === 'stroke' ? map.strokes.find((x) => x.id === selected.id) : map.walls.find((x) => x.id === selected.id)) : undefined;
  const selOk = selected ? (selected.kind === 'token' ? canTokens : canEdit) : false;
  const selPanel = !!selected && selOk && !!(selItem || selShape);   // há painel de item aberto

  return (
    <Box sx={{ position: 'relative', height: table ? '100%' : fill ? undefined : 'calc(100vh - 64px - 48px)', flex: fill ? 1 : undefined, minHeight: 460, borderRadius: table ? 0 : 3, overflow: 'hidden', bgcolor: 'background.paper', border: table ? 'none' : `1px solid ${c.outlineVariant}` }}>
      <MapCanvas tableId={mapId} canTokens={canTokens} canEdit={canEdit} />

      {/* Barra de ferramentas */}
      <Box sx={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'center', maxWidth: panelOpen && !compact ? 'calc(100% - 280px)' : 'calc(100% - 16px)' }}>
        <Box sx={{ display: 'flex', px: 0.5, alignItems: 'center', borderRadius: 3, height: 48, bgcolor: c.surfaceContainerHigh, boxShadow: 1 }}>
          <T v="select" label="Selecionar e mover" icon={<NearMe />} ok />
          <T v="draw" label="Paredes" icon={<Edit />} ok={canEdit} />
          <T v="pen" label="Desenho livre" icon={<Brush />} ok={canEdit} />
          <T v="erase" label="Apagar" icon={<AutoFixOff />} ok={canTokens} />
        </Box>
        <Box sx={{ display: 'flex', px: 0.5, alignItems: 'center', borderRadius: 3, height: 48, bgcolor: c.surfaceContainerHigh, boxShadow: 1 }}>
          <Tooltip title={canEdit ? 'Importar imagem para o mapa' : 'Importar imagem (sem permissão)'}><span><IconButton aria-label="importar imagem" disabled={!canEdit} onClick={() => file.current?.click()}><ImageIcon /></IconButton></span></Tooltip>
          <Tooltip title={canEdit ? 'Fundo do mapa' : 'Fundo (sem permissão)'}><span><IconButton aria-label="fundo do mapa" disabled={!canEdit} onClick={(e) => setBgAnchor(e.currentTarget)}><Wallpaper /></IconButton></span></Tooltip>
          <Tooltip title={canEdit ? (map.bg.snap ? 'Snap na grade: ligado (Alt inverte)' : 'Snap na grade: desligado (mapa livre)') : 'Snap (sem permissão)'}><span><IconButton aria-label="snap na grade" aria-pressed={!!map.bg.snap} disabled={!canEdit} onClick={() => setBg(mapId, { snap: !map.bg.snap })} sx={map.bg.snap ? { bgcolor: c.secondaryContainer, color: c.onSecondaryContainer } : undefined}><GridOn /></IconButton></span></Tooltip>
          <Tooltip title={immersive ? 'Sair do modo imersivo (Esc)' : 'Modo imersivo: só o mapa'}><IconButton aria-label="modo imersivo" aria-pressed={immersive} onClick={() => setImmersive(!immersive)} sx={immersive ? { bgcolor: c.secondaryContainer, color: c.onSecondaryContainer } : undefined}>{immersive ? <FullscreenExit /> : <Fullscreen />}</IconButton></Tooltip>
          {table && <Tooltip title={panelOpen ? 'Esconder dados e voz' : 'Dados e voz'}><IconButton aria-label="dados e voz" aria-pressed={panelOpen} onClick={() => setPanel(!panelOpen)} sx={panelOpen ? { bgcolor: c.secondaryContainer, color: c.onSecondaryContainer } : undefined}><Casino /></IconButton></Tooltip>}
          <Tooltip title="Limpar mapa (mantém o fundo)"><span><IconButton aria-label="limpar mapa" disabled={!canEdit} onClick={() => clear(mapId)} sx={{ color: c.error }}><Delete /></IconButton></span></Tooltip>
        </Box>
        {toolbarExtra && <Box sx={{ display: 'flex', px: 0.5, alignItems: 'center', borderRadius: 3, height: 48, bgcolor: c.surfaceContainerHigh, boxShadow: 1 }}>{toolbarExtra}</Box>}
        <input ref={file} type="file" accept="image/*" hidden aria-label="arquivo de imagem" onChange={(e) => onFile(e.target.files?.[0])} />
        <input ref={bgFile} type="file" accept="image/*" hidden aria-label="imagem de fundo" onChange={(e) => onBgFile(e.target.files?.[0])} />
        {tool === 'pen' && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, height: 48, borderRadius: 3, bgcolor: c.surfaceContainerHigh, boxShadow: 1 }}>
            {PEN_COLORS.map((col) => <Box key={col} component="button" aria-label={`cor ${col}`} aria-pressed={pen.color === col} onClick={() => setPen({ color: col })} sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: col, border: `2px solid ${pen.color === col ? c.primary : c.outlineVariant}`, cursor: 'pointer', p: 0 }} />)}
            <input type="color" aria-label="cor livre" value={pen.color} onChange={(e) => setPen({ color: e.target.value })} style={{ width: 28, height: 28, border: 0, background: 'none', padding: 0 }} />
            <Slider size="small" min={1} max={24} value={pen.width} onChange={(_, v) => setPen({ width: v as number })} aria-label="espessura" sx={{ width: 90 }} />
          </Box>
        )}
      </Box>

      {/* Item selecionado */}
      {selected && selItem && selOk && (
        <Paper elevation={3} sx={{ position: 'absolute', zIndex: 5, p: 1.5, bgcolor: c.surfaceContainerLow, ...(compact ? { left: 8, right: 8, bottom: 148 } : { left: 12, top: 12, width: 220 }) }}>
          <Stack spacing={1}>
            <Typography variant="subtitle2" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Tune fontSize="small" /><Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selected.kind === 'token' ? (selItem as { label?: string }).label ?? 'Token' : 'Imagem'}</Box><IconButton size="small" aria-label="tirar seleção" onClick={() => select(null)} sx={{ m: -0.5 }}><Close fontSize="small" /></IconButton></Typography>
            <Box><Typography variant="caption" color="text.secondary">Rotação {Math.round((selItem as { rotation?: number }).rotation ?? 0)}°</Typography>
              <Slider size="small" min={-180} max={180} value={(selItem as { rotation?: number }).rotation ?? 0} onChange={(_, v) => updateItem(mapId, selected, { rotation: v as number })} aria-label="rotação" /></Box>
            {selected.kind === 'token' && <Box><Typography variant="caption" color="text.secondary">Tamanho {(selItem as { size?: number }).size ?? 24}px</Typography>
              <Slider size="small" min={16} max={160} value={(selItem as { size?: number }).size ?? 24} onChange={(_, v) => updateItem(mapId, selected, { size: v as number })} aria-label="tamanho" /></Box>}
            <Stack direction="row" spacing={1}><Button size="small" startIcon={<ContentCopy />} onClick={() => duplicate(mapId, selected)} sx={{ flex: 1 }}>Duplicar</Button><Button size="small" color="error" startIcon={<Delete />} onClick={() => removeItem(mapId, selected)} sx={{ flex: 1 }}>Remover</Button></Stack>
          </Stack>
        </Paper>
      )}

      {selected && selShape && selOk && (
        <Paper elevation={3} sx={{ position: 'absolute', zIndex: 5, p: 1.5, bgcolor: c.surfaceContainerLow, ...(compact ? { left: 8, right: 8, bottom: 148 } : { left: 12, top: 12, width: 220 }) }}>
          <Stack spacing={1}>
            <Typography variant="subtitle2" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Tune fontSize="small" /><Box component="span" sx={{ flex: 1 }}>{selected.kind === 'wall' ? 'Parede' : 'Traço'}</Box><IconButton size="small" aria-label="tirar seleção" onClick={() => select(null)} sx={{ m: -0.5 }}><Close fontSize="small" /></IconButton></Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75 }}>
              {PEN_COLORS.map((col) => <Box key={col} component="button" aria-label={`cor ${col}`} aria-pressed={selShape.color === col} onClick={() => updateShape(mapId, selected, { color: col })} sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: col, border: `2px solid ${selShape.color === col ? c.primary : c.outlineVariant}`, cursor: 'pointer', p: 0 }} />)}
              <input type="color" aria-label="cor livre" value={/^#[0-9a-f]{6}$/i.test(selShape.color ?? '') ? selShape.color : '#000000'} onChange={(e) => updateShape(mapId, selected, { color: e.target.value })} style={{ width: 28, height: 28, border: 0, background: 'none', padding: 0 }} />
            </Box>
            <Box><Typography variant="caption" color="text.secondary">Espessura {selShape.width ?? 5}px</Typography>
              <Slider size="small" min={1} max={24} value={selShape.width ?? 5} onChange={(_, v) => updateShape(mapId, selected, { width: v as number })} aria-label="espessura" /></Box>
            <Typography variant="caption" color="text.secondary">Arraste para mover (Alt inverte o snap).</Typography>
            <Stack direction="row" spacing={1}><Button size="small" startIcon={<ContentCopy />} onClick={() => duplicate(mapId, selected)} sx={{ flex: 1 }}>Duplicar</Button><Button size="small" color="error" startIcon={<Delete />} onClick={() => removeItem(mapId, selected)} sx={{ flex: 1 }}>Remover</Button></Stack>
          </Stack>
        </Paper>
      )}

      <Popover open={!!bgAnchor} anchorEl={bgAnchor} onClose={() => setBgAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} transformOrigin={{ vertical: 'top', horizontal: 'center' }}>
        <Stack spacing={2} sx={{ p: 2, width: 320 }}>
          <Typography variant="subtitle1">Fundo do mapa</Typography>
          <ColorPicker label="Cor de fundo" value={map.bg.color} onChange={(v) => setBg(mapId, { color: v })} />
          <Box><Typography variant="caption" color="text.secondary">Grade</Typography>
            <ToggleButtonGroup exclusive size="small" fullWidth value={map.bg.grid} onChange={(_, v) => v && setBg(mapId, { grid: v })} sx={{ mt: 0.5 }}><ToggleButton value="dots">Pontos</ToggleButton><ToggleButton value="lines">Linhas</ToggleButton><ToggleButton value="none">Nenhuma</ToggleButton></ToggleButtonGroup></Box>
          {map.bg.grid !== 'none' && <Box><Typography variant="caption" color="text.secondary">Tamanho da célula {map.bg.size}px</Typography><Slider size="small" min={12} max={120} value={map.bg.size} onChange={(_, v) => setBg(mapId, { size: v as number })} aria-label="tamanho da grade" /></Box>}
          <FormControlLabel control={<Switch size="small" checked={!!map.bg.snap} onChange={(_, v) => setBg(mapId, { snap: v })} />} label={<Typography variant="body2">Prender à grade (snap)</Typography>} />
          <Stack direction="row" spacing={1}><Button variant="outlined" onClick={() => bgFile.current?.click()}>{map.bg.image ? 'Trocar imagem de fundo' : 'Imagem de fundo'}</Button>{map.bg.image && <Button color="error" onClick={() => setBg(mapId, { image: undefined, repeat: undefined, imgScale: undefined })}>Remover</Button>}</Stack>
          {map.bg.image && <>
            <Box><Typography variant="caption" color="text.secondary">Repetição da imagem</Typography>
              <ToggleButtonGroup exclusive size="small" fullWidth value={map.bg.repeat ?? 'none'} onChange={(_, v) => v && setBg(mapId, { repeat: v === 'none' ? undefined : v })} sx={{ mt: 0.5 }} aria-label="repetição da imagem de fundo">
                <ToggleButton value="none">Uma vez</ToggleButton><ToggleButton value="tile">Ladrilho</ToggleButton><ToggleButton value="x">Horiz.</ToggleButton><ToggleButton value="y">Vert.</ToggleButton>
              </ToggleButtonGroup></Box>
            <Box><Typography variant="caption" color="text.secondary">Tamanho da imagem {Math.round((map.bg.imgScale ?? 1) * 100)}%{map.bg.repeat && map.bg.repeat !== 'none' ? ' (cada ladrilho)' : ''}</Typography>
              <Slider size="small" min={0.1} max={3} step={0.05} value={map.bg.imgScale ?? 1} onChange={(_, v) => setBg(mapId, { imgScale: v === 1 ? undefined : (v as number) })} aria-label="tamanho da imagem de fundo" /></Box>
          </>}
        </Stack>
      </Popover>

      {table && panelOpen && !(compact && selPanel) && <Paper elevation={3} sx={{ position: 'absolute', zIndex: 4, bgcolor: c.surfaceContainerLow, overflow: 'auto', ...(compact ? { bottom: 148, left: 8, right: 8, maxHeight: 'calc(100% - 336px)' } : { top: 12, right: 12, width: 232, maxHeight: 'calc(100% - 24px)' }) }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}><Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth" sx={{ minHeight: 44, flex: 1 }}><Tab label="Dados" sx={{ minHeight: 44 }} /><Tab label="Voz" sx={{ minHeight: 44 }} /></Tabs><IconButton size="small" aria-label="esconder dados e voz" onClick={() => setPanel(false)} sx={{ mx: 0.5 }}><Close fontSize="small" /></IconButton></Box>
        {tab === 0 ? <DicePanel tableId={table.id} /> : <VoiceTab table={table} />}
      </Paper>}
      <Hotbar table={table} system={system} />
      {table && <><TableDrawer table={table} open={drawer} onClose={() => setDrawer(false)} />
        {!drawer && <Tooltip title="Gaveta: sua ficha e as notas da mesa"><Button variant="contained" onClick={() => setDrawer(true)} startIcon={<Inventory />} aria-label="abrir gaveta" sx={{ position: 'absolute', right: { xs: 8, sm: 12 }, bottom: { xs: 100, sm: 12 }, borderRadius: '20px 20px 8px 8px', border: `1px solid ${c.outlineVariant}`, bgcolor: c.surfaceContainerHigh, color: c.onSurface, boxShadow: 2, '&:hover': { bgcolor: c.surfaceContainerHighest } }}>Gaveta</Button></Tooltip>}</>}
    </Box>
  );
}
