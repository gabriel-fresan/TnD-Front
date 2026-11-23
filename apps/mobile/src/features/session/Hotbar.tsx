import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { IconButton, Menu, Text, useTheme } from 'react-native-paper';
import { AssetPreset, System, Table, can, useApp, useMapStore } from '@td/core';
import { AssetDialog, AssetThumb } from '../../components/Assets';
import { useM3 } from '../../theme';

/** Barra de acesso rápido: recursos da mesa (quem tem map.edit adiciona) + presets do sistema. */
export function Hotbar({ table, system }: { table: Table; system?: System }) {
  const t = useTheme(); const { c } = useM3();
  const meId = useApp((s) => s.meId), addAsset = useApp((s) => s.addAsset), removeAsset = useApp((s) => s.removeAsset);
  const armed = useMapStore((s) => s.armed), arm = useMapStore((s) => s.arm);
  const [open, setOpen] = useState(false); const [menu, setMenu] = useState<string | null>(null);
  const canEdit = can(table, meId, 'map.edit'), canTokens = can(table, meId, 'map.tokens');
  const slot = (a: AssetPreset, removable: boolean) => {
    const allowed = a.kind === 'token' ? canTokens : canEdit; const on = armed?.id === a.id;
    const btn = (
      <Pressable key={a.id} disabled={!allowed} accessibilityLabel={`usar ${a.name}`} accessibilityHint={removable && canEdit ? 'segure para mais opções' : undefined} accessibilityState={{ selected: on, disabled: !allowed }}
        onPress={() => arm(on ? null : a)} onLongPress={() => { if (removable && canEdit) setMenu(a.id); }}
        style={{ width: 52, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: allowed ? 1 : 0.4, backgroundColor: on ? t.colors.primaryContainer : t.colors.surfaceVariant, borderWidth: on ? 2 : 0, borderColor: t.colors.primary }}>
        <AssetThumb a={a} size={40} />
      </Pressable>
    );
    // segurar abre um menu (antes removia na hora, sem confirmar)
    return removable && canEdit ? (
      <Menu key={a.id} visible={menu === a.id} onDismiss={() => setMenu(null)} anchor={btn} anchorPosition="top">
        <Menu.Item title={a.name} disabled titleStyle={{ fontWeight: '600' }} />
        <Menu.Item leadingIcon="delete-outline" title="Remover da barra" onPress={() => { removeAsset({ kind: 'table', id: table.id }, a.id); if (on) arm(null); setMenu(null); }} />
      </Menu>
    ) : btn;
  };
  return (
    <View>
      {armed && (
        <View style={{ alignSelf: 'center', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 12, paddingRight: 2, marginBottom: 6, borderRadius: 16, backgroundColor: c.inverseSurface }}>
          <Text variant="labelMedium" numberOfLines={2} style={{ color: c.inverseOnSurface, flexShrink: 1, paddingVertical: 6 }}>Toque no mapa para colocar {armed.name}</Text>
          <IconButton icon="close" size={16} iconColor={c.inverseOnSurface} accessibilityLabel="cancelar" onPress={() => arm(null)} style={{ margin: 0 }} />
        </View>
      )}
      <View style={{ borderRadius: 16, backgroundColor: t.colors.elevation.level2, padding: 6, flexDirection: 'row', alignItems: 'center' }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center', paddingHorizontal: 4 }}>
          {table.assets.map((a) => slot(a, true))}
          {canEdit && <IconButton icon="plus" mode="outlined" accessibilityLabel="adicionar à barra" onPress={() => setOpen(true)} />}
          {(system?.assets.length ?? 0) > 0 && <View style={{ width: 1, height: 36, backgroundColor: t.colors.outlineVariant }} />}
          {(system?.assets ?? []).map((a) => slot(a, false))}
        </ScrollView>
      </View>
      <AssetDialog visible={open} onDismiss={() => setOpen(false)} onAdd={(a) => addAsset({ kind: 'table', id: table.id }, a)} />
    </View>
  );
}
