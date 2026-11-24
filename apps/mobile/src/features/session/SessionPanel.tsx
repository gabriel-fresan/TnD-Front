import { useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { Button, IconButton, Menu, Modal, Portal, Surface, Text, useTheme } from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Channel, Table, can, channelCan, channelKey, normMap, useApp, useMapStore, useVoiceStore } from '@td/core';
import { MapCanvas } from './MapCanvas';
import { Hotbar } from './Hotbar';
import { DicePanel } from '../dice/DicePanel';
import { MusicBrowser, PlayerBar } from '../voice/MusicUI';
import { useMusic } from '../voice/music';
import { DrawerHandle, TableDrawer } from './TableDrawer';
import { CallStrip } from '../voice/CallBar';
import { ColorSwatches } from '../../components/ColorSwatches';
import { FormDialog, Stepper, SegmentedButtons } from '../../components/ui';
import { useM3 } from '../../theme';

const PEN = ['#B3261E', '#1E5AA8', '#2E7D4F', '#B8860B', '#7B3FA0', '#000000', '#FFFFFF'];
const pickImg = async (q = 0.4) => { const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: q, base64: true }); const a = r.assets?.[0]; return !r.canceled && a?.base64 ? { uri: `data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}`, w: a.width, h: a.height } : null; };

/** Mapa em tela cheia: o mapa ocupa tudo e os controles flutuam por cima (nada de rolar a página). */
export function MapScreen({ table, channel, libId, libName }: { table?: Table; channel?: Channel; libId?: string; libName?: string }) {
  const t = useTheme(); const { c } = useM3(); const router = useRouter(); const insets = useSafeAreaInsets();
  const mapId = libId ? `lib/${libId}` : channelKey(table!.id, channel!.id);
  const meId = useApp((s) => s.meId), systems = useApp((s) => s.systems);
  const system = table ? systems.find((s) => s.id === table.systemId) : undefined;
  const write = libId || !table || !channel ? true : channelCan(table, meId, channel, 'write');
  const canTokens = write && (!table || can(table, meId, 'map.tokens')), canEdit = write && (!table || can(table, meId, 'map.edit'));
  const { tool, setTool, addImage, clear, pen, setPen, selected, removeItem, updateItem, updateShape, undo, redo, duplicate, select } = useMapStore();
  const setBg = useMapStore.getState().setBg;
  const map = normMap(useMapStore((s) => s.maps[mapId]));
  const [more, setMore] = useState(false), [bgOpen, setBgOpen] = useState(false), [dice, setDice] = useState(false), [bar, setBar] = useState(true), [tools, setTools] = useState(true), [immersive, setImmersive] = useState(false), [music, setMusic] = useState(false), [drawer, setDrawer] = useState(false);
  const playing = useMusic((m) => m.tableId === table?.id && m.queue.length > 0);
  // zoom do mapa: na linha da gaveta quando o lado esquerdo dela está livre; senão, logo acima da pilha de baixo
  const [stackH, setStackH] = useState(0), [hotH, setHotH] = useState(0);
  const inCall = useVoiceStore((v) => !!v.joinedKey);
  const leftBusy = !!table && !drawer && (playing || inCall);
  const zoomBottom = insets.bottom + 8 + (!table ? stackH + 8 : leftBusy ? stackH + 8 : bar && hotH ? hotH + 8 : 0) + (table && !leftBusy ? 2 : 0);
  const selItem = selected ? (selected.kind === 'token' ? map.tokens.find((x) => x.id === selected.id) : selected.kind === 'image' ? map.images.find((x) => x.id === selected.id) : undefined) : undefined;
  const selShape = selected && (selected.kind === 'stroke' || selected.kind === 'wall') ? (selected.kind === 'stroke' ? map.strokes.find((x) => x.id === selected.id) : map.walls.find((x) => x.id === selected.id)) : undefined;
  const selOk = selected ? (selected.kind === 'token' ? canTokens : canEdit) : false;
  const pill = { backgroundColor: c.surfaceContainerHigh, borderRadius: 24 } as const;
  const T = ({ v, icon, label, ok }: { v: 'select' | 'tokens' | 'draw' | 'pen' | 'erase'; icon: string; label: string; ok: boolean }) =>
    <IconButton icon={icon} accessibilityLabel={label} disabled={!ok} mode={tool === v ? 'contained' : undefined} containerColor={tool === v ? c.secondaryContainer : undefined} iconColor={tool === v ? c.onSecondaryContainer : undefined} onPress={() => setTool(v)} style={{ margin: 2 }} />;

  return (
    <View style={{ flex: 1, backgroundColor: c.surface, overflow: 'hidden' }}>{/* a gaveta fechada fica abaixo da tela: sem isto, na web a página ganhava rolagem */}
      <MapCanvas tableId={mapId} canTokens={canTokens} canEdit={canEdit} controlsBottom={immersive ? insets.bottom + 8 : zoomBottom} />

      {/* modo imersivo: só o mapa e um botão pequeno para sair */}
      {immersive && <IconButton icon="fullscreen-exit" mode="contained-tonal" accessibilityLabel="sair do modo imersivo" onPress={() => setImmersive(false)} style={{ position: 'absolute', top: insets.top + 8, right: 8, margin: 0, opacity: 0.8 }} />}

      {/* topo: voltar + título + dados */}
      {!immersive && <View style={{ position: 'absolute', top: insets.top + 8, left: 8, right: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }} pointerEvents="box-none">
        <IconButton icon="arrow-left" mode="contained-tonal" accessibilityLabel="voltar" onPress={() => router.back()} style={{ margin: 0 }} />
        <Surface elevation={2} style={[pill, { paddingHorizontal: 14, paddingVertical: 8, flexShrink: 1 }]}><Text variant="titleSmall" numberOfLines={1}>{libName ?? channel?.name}</Text></Surface>
        <View style={{ flex: 1 }} />
        {table && <IconButton icon="music-note" mode="contained-tonal" accessibilityLabel="música" onPress={() => setMusic(true)} style={{ margin: 0 }} />}
        <IconButton icon="dice-d20-outline" mode="contained-tonal" accessibilityLabel="dados" onPress={() => setDice(true)} style={{ margin: 0 }} />
        <Menu visible={more} onDismiss={() => setMore(false)} anchor={<IconButton icon="dots-vertical" mode="contained-tonal" accessibilityLabel="mais opções do mapa" onPress={() => setMore(true)} style={{ margin: 0 }} />}>
          {table && <Menu.Item leadingIcon="content-save-outline" title="Salvar na biblioteca" onPress={() => { setMore(false); useApp.getState().createLibraryMap(channel?.name ?? 'Mapa', table.systemId, mapId); }} />}
          <Menu.Item leadingIcon="image-plus" title="Importar imagem" disabled={!canEdit} onPress={async () => { setMore(false); const i = await pickImg(); if (i) addImage(mapId, i); }} />
          <Menu.Item leadingIcon="wallpaper" title="Fundo do mapa" disabled={!canEdit} onPress={() => { setMore(false); setBgOpen(true); }} />
          <Menu.Item leadingIcon="delete-outline" title="Limpar mapa" disabled={!canEdit} onPress={() => { setMore(false); clear(mapId); }} />
          <Menu.Item leadingIcon="fullscreen" title="Modo imersivo (só o mapa)" onPress={() => { setMore(false); setImmersive(true); }} />
          <Menu.Item leadingIcon={bar ? 'chevron-down' : 'chevron-up'} title={bar ? 'Ocultar barra rápida' : 'Mostrar barra rápida'} onPress={() => { setMore(false); setBar((b) => !b); }} />
        </Menu>
      </View>}

      {/* esquerda: ferramentas (recolhíveis) */}
      {!immersive && <View style={{ position: 'absolute', left: 8, top: insets.top + 72 }} pointerEvents="box-none">
        <Surface elevation={2} style={[pill, { alignItems: 'center', paddingVertical: 4 }]}>
          <IconButton icon={tools ? 'chevron-up' : 'chevron-down'} size={18} accessibilityLabel={tools ? 'recolher ferramentas' : 'mostrar ferramentas'} onPress={() => setTools((v) => !v)} style={{ margin: 0 }} />
          {tools && <>
            <T v="select" icon="cursor-default-outline" label="Selecionar e mover" ok />
            <T v="draw" icon="vector-line" label="Paredes" ok={canEdit} />
            <T v="pen" icon="draw" label="Desenho livre" ok={canEdit} />
            <T v="erase" icon="eraser" label="Apagar" ok={canTokens} />
            <View style={{ width: 28, height: 1, backgroundColor: c.outlineVariant, marginVertical: 2 }} />
            <IconButton icon="undo" accessibilityLabel="desfazer" disabled={!canEdit} onPress={() => undo(mapId)} style={{ margin: 2 }} />
            <IconButton icon="redo" accessibilityLabel="refazer" disabled={!canEdit} onPress={() => redo(mapId)} style={{ margin: 2 }} />
          </>}
        </Surface>
        {tool === 'pen' && tools && (
          <Surface elevation={2} style={[pill, { marginTop: 8, padding: 6, alignItems: 'center', gap: 4 }]}>
            {PEN.slice(0, 5).map((col) => <IconButton key={col} icon={pen.color === col ? 'check' : 'blank'} size={12} iconColor={col === '#FFFFFF' ? '#000' : '#fff'} containerColor={col} accessibilityLabel={`cor ${col}`} onPress={() => setPen({ color: col })} style={{ margin: 0, width: 24, height: 24, borderWidth: 1, borderColor: t.colors.outlineVariant }} />)}
            <IconButton icon="plus" size={14} accessibilityLabel="mais espessa" onPress={() => setPen({ width: Math.min(30, pen.width + 2) })} style={{ margin: 0 }} />
            <Text variant="labelSmall">{pen.width}</Text>
            <IconButton icon="minus" size={14} accessibilityLabel="mais fina" onPress={() => setPen({ width: Math.max(1, pen.width - 2) })} style={{ margin: 0 }} />
          </Surface>
        )}
      </View>}

      {/* item selecionado */}
      {!immersive && selected && selItem && selOk && (
        <Surface elevation={3} style={{ position: 'absolute', right: 8, top: insets.top + 72, borderRadius: 16, padding: 10, gap: 6, width: 224 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text variant="titleSmall" numberOfLines={1} style={{ flex: 1 }}>{selected.kind === 'token' ? (selItem as { label?: string }).label ?? 'Token' : 'Imagem'}</Text><IconButton icon="close" size={18} accessibilityLabel="tirar seleção" onPress={() => select(null)} style={{ margin: 0 }} /></View>
          <Stepper label="Rotação" unit="°" value={Math.round((selItem as { rotation?: number }).rotation ?? 0)} step={5} min={-180} max={180} onChange={(v) => updateItem(mapId, selected, { rotation: v })} />
          {selected.kind === 'token' && <Stepper label="Tamanho" unit="px" value={(selItem as { size?: number }).size ?? 24} step={8} min={16} max={160} onChange={(v) => updateItem(mapId, selected, { size: v })} />}
          <View style={{ flexDirection: 'row' }}><Button compact icon="content-copy" style={{ flex: 1 }} onPress={() => duplicate(mapId, selected)}>Duplicar</Button><Button compact icon="delete" textColor={t.colors.error} style={{ flex: 1 }} onPress={() => removeItem(mapId, selected)}>Remover</Button></View>
        </Surface>
      )}

      {/* traço ou parede selecionados: cor, espessura e remover (arrastar move) */}
      {!immersive && selected && selShape && selOk && (
        <Surface elevation={3} style={{ position: 'absolute', right: 8, top: insets.top + 72, borderRadius: 16, padding: 10, gap: 6, width: 224 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text variant="titleSmall" style={{ flex: 1 }}>{selected.kind === 'wall' ? 'Parede' : 'Traço'}</Text><IconButton icon="close" size={18} accessibilityLabel="tirar seleção" onPress={() => select(null)} style={{ margin: 0 }} /></View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{PEN.map((col) => <IconButton key={col} icon={selShape.color === col ? 'check' : 'blank'} size={12} iconColor={col === '#FFFFFF' ? '#000' : '#fff'} containerColor={col} accessibilityLabel={`cor ${col}`} onPress={() => updateShape(mapId, selected, { color: col })} style={{ margin: 0, width: 26, height: 26 }} />)}</View>
          <Stepper label="Espessura" unit="px" value={selShape.width ?? 5} step={1} min={1} max={24} onChange={(v) => updateShape(mapId, selected, { width: v })} />
          <Text variant="labelSmall" style={{ opacity: 0.7 }}>Arraste para mover.</Text>
          <View style={{ flexDirection: 'row' }}><Button compact icon="content-copy" style={{ flex: 1 }} onPress={() => duplicate(mapId, selected)}>Duplicar</Button><Button compact icon="delete" textColor={t.colors.error} style={{ flex: 1 }} onPress={() => removeItem(mapId, selected)}>Remover</Button></View>
        </Surface>
      )}

      {/* base, de cima para baixo e no fluxo (nada se sobrepõe): [chamada] · [player compacto | gaveta] · barra rápida */}
      {!immersive && (
        <View pointerEvents="box-none" onLayout={(e) => setStackH(Math.round(e.nativeEvent.layout.height))} style={{ position: 'absolute', left: 8, right: 8, bottom: insets.bottom + 8, gap: 8 }}>
          {/* com música tocando, a chamada ganha linha própria; sem música, divide a linha com a gaveta */}
          {!drawer && (playing || !table) && <CallStrip variant="pill" />}
          {table && !drawer && <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <View style={{ flex: 1 }}>{playing ? <PlayerBar table={table} onOpen={() => setMusic(true)} /> : <CallStrip variant="pill" />}</View>
            <DrawerHandle onPress={() => setDrawer(true)} />
          </View>}
          {bar && table && <View onLayout={(e) => setHotH(Math.round(e.nativeEvent.layout.height))}><Hotbar table={table} system={system} /></View>}
        </View>
      )}
      {table && <TableDrawer table={table} open={drawer} onClose={() => setDrawer(false)} />}
      {table && <MusicBrowser table={table} visible={music} onDismiss={() => setMusic(false)} />}

      <Portal>
        <Modal visible={dice} onDismiss={() => setDice(false)} contentContainerStyle={{ alignSelf: 'center' }}><DicePanel tableId={table?.id} /></Modal>
      </Portal>
      <FormDialog visible={bgOpen} title="Fundo do mapa" submitLabel="Pronto" onDismiss={() => setBgOpen(false)} onSubmit={() => setBgOpen(false)}>
        <ColorSwatches label="Cor de fundo" value={map.bg.color} onChange={(v) => setBg(mapId, { color: v })} />
        <SegmentedButtons value={map.bg.grid} onValueChange={(v) => setBg(mapId, { grid: v as 'dots' | 'lines' | 'none' })} buttons={[{ value: 'dots', label: 'Pontos' }, { value: 'lines', label: 'Linhas' }, { value: 'none', label: 'Nenhuma' }]} />
        {map.bg.grid !== 'none' && <Stepper label="Célula" unit="px" value={map.bg.size} step={4} min={12} max={120} onChange={(v) => setBg(mapId, { size: v })} />}
        <Button mode="outlined" icon="image" onPress={async () => { const i = await pickImg(0.6); if (i) setBg(mapId, { image: i }); }}>{map.bg.image ? 'Trocar imagem de fundo' : 'Imagem de fundo'}</Button>
        {map.bg.image && <>
          <Image source={{ uri: map.bg.image.uri }} style={{ height: 70, borderRadius: 8 }} resizeMode="cover" />
          <SegmentedButtons value={map.bg.repeat ?? 'none'} onValueChange={(v) => setBg(mapId, { repeat: v === 'none' ? undefined : (v as 'tile' | 'x' | 'y') })} buttons={[{ value: 'none', label: 'Uma vez' }, { value: 'tile', label: 'Ladrilho' }, { value: 'x', label: 'Horiz.' }, { value: 'y', label: 'Vert.' }]} />
          <Stepper label="Tamanho da imagem" unit="%" value={Math.round((map.bg.imgScale ?? 1) * 100)} step={10} min={10} max={300} onChange={(v) => setBg(mapId, { imgScale: v === 100 ? undefined : v / 100 })} />
          <Button textColor={t.colors.error} onPress={() => setBg(mapId, { image: undefined, repeat: undefined, imgScale: undefined })}>Remover imagem</Button></>}
      </FormDialog>
    </View>
  );
}
