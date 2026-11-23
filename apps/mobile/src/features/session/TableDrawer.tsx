import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Icon, IconButton, Surface, Text } from 'react-native-paper';
import { Table, chatConvId, useApp } from '@td/core';
import { ChatThread } from '../../components/ChatThread';
import { Choice, Monogram, Tabs } from '../../components/ui';
import { CharacterSheetBody } from '../characters/CharacterSheetBody';
import { NotesList } from '../notes/NotesList';
import { useM3 } from '../../theme';

/**
 * Gaveta do tampo da mesa (como na web): sobe de baixo do mapa com a ficha do seu personagem e as notas da mesa.
 * Arraste a alça para mudar a altura.
 */
export function TableDrawer({ table, open, onClose }: { table: Table; open: boolean; onClose: () => void }) {
  const { c } = useM3(); const { height: winH } = useWindowDimensions();
  const meId = useApp((s) => s.meId), chars = useApp((s) => s.characters);
  const mine = useMemo(() => chars.filter((x) => x.tableId === table.id && x.ownerId === meId).sort((a, b) => Number(b.kind === 'pc') - Number(a.kind === 'pc')), [chars, table.id, meId]);
  const [tab, setTab] = useState<'ficha' | 'notas' | 'chat'>('ficha'); const [sel, setSel] = useState<string | null>(null);
  const cur = mine.find((x) => x.id === sel) ?? mine[0];
  const max = Math.round(winH * 0.92), min = 220;
  const [h, setH] = useState(Math.round(winH * 0.58)); const h0 = useRef(h); const hRef = useRef(h); hRef.current = h;
  const y = useRef(new Animated.Value(open ? 0 : 1)).current;
  useEffect(() => { Animated.timing(y, { toValue: open ? 0 : 1, duration: 240, useNativeDriver: true }).start(); }, [open, y]);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { h0.current = hRef.current; },
    onPanResponderMove: (_, g) => setH(Math.round(Math.min(max, Math.max(min, h0.current - g.dy)))),
    onPanResponderRelease: (_, g) => { if (g.dy > 90 && hRef.current <= min + 40) onClose(); },
  }), [max, onClose]);

  return (
    <Animated.View pointerEvents={open ? 'auto' : 'none'} accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h, zIndex: 20, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, h + 24] }) }] }}>
      <Surface elevation={4} style={{ flex: 1, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', backgroundColor: c.surfaceContainerLow }}>
        <View {...pan.panHandlers} accessibilityRole="adjustable" accessibilityLabel="redimensionar gaveta" style={{ height: 28, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: c.outline, opacity: 0.6 }} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 8, paddingRight: 4 }}>
          <View style={{ flex: 1 }}><Tabs value={tab} onChange={(v) => setTab(v as typeof tab)} tabs={[{ value: 'ficha', label: 'Minha ficha', icon: 'card-account-details-outline' }, { value: 'notas', label: 'Notas', icon: 'note-text-outline' }, { value: 'chat', label: 'Chat', icon: 'chat-outline' }]} /></View>
          <IconButton icon="close" accessibilityLabel="fechar gaveta" onPress={onClose} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}>
          {tab === 'ficha' ? (cur ? <>
            {mine.length > 1 && <Choice wrap={false} value={cur.id} onChange={setSel} options={mine.map((x) => ({ value: x.id, label: x.name + (x.kind !== 'pc' ? (x.kind === 'npc' ? ' (NPC)' : ' (monstro)') : '') }))} />}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Monogram seed={cur.id} label={cur.name} size={40} /><Text variant="titleLarge" style={{ flex: 1 }} numberOfLines={1}>{cur.name}</Text></View>
            <CharacterSheetBody id={cur.id} />
          </> : <Text style={{ opacity: 0.7, textAlign: 'center', padding: 24 }}>Você ainda não tem personagem nesta mesa. Crie um no canal de personagens.</Text>)
            : tab === 'notas' ? <NotesList tableId={table.id} />
            : (() => { const ch = table.channels.find((x) => x.kind === 'chat'); return ch ? <ChatThread tableId={table.id} conversationId={chatConvId(table.id, ch)} height={320} /> : <Text style={{ opacity: 0.7, textAlign: 'center', padding: 24 }}>Esta mesa não tem canal de chat.</Text>; })()}
        </ScrollView>
      </Surface>
    </Animated.View>
  );
}

/** Botão-aba da gaveta (canto do mapa, como na web). */
export function DrawerHandle({ onPress, style }: { onPress: () => void; style?: object }) {
  const { c } = useM3();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="abrir gaveta" onPress={onPress} style={[{ height: 44, paddingHorizontal: 16, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderBottomLeftRadius: 10, borderBottomRightRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surfaceContainerHigh, borderWidth: 1, borderColor: c.outlineVariant }, style]}>
      <Icon source="archive-outline" size={20} color={c.onSurface} />
      <Text variant="labelLarge">Gaveta</Text>
    </Pressable>
  );
}
