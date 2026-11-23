import { View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import { characterSheets, useApp } from '@td/core';
import { SheetView } from '../../components/SheetView';

/** Corpo da ficha de um personagem (tipo/expansões + blocos). Usado na página do personagem e na gaveta do mapa. */
export function CharacterSheetBody({ id }: { id: string }) {
  const chars = useApp((s) => s.characters), systems = useApp((s) => s.systems), tables = useApp((s) => s.tables), meId = useApp((s) => s.meId), saved = useApp((s) => s.savedSheets);
  const { setCharacterValue, setCharacterText } = useApp.getState();
  const c = chars.find((x) => x.id === id);
  if (!c) return null;
  const table = tables.find((t) => t.id === c.tableId);
  const canEdit = c.ownerId === meId || table?.gmId === meId;
  const system = systems.find((s) => s.id === (table?.systemId ?? c.systemId));
  const sheets = saved.filter((x) => x.ownerId === meId);
  const sheet = !system ? saved.find((x) => x.id === c.sheetId) : undefined;
  return (
    <View style={{ gap: 12 }}>
      {system && canEdit && (system.sheets ?? []).length > 0 && <View style={{ gap: 8 }}>
        {system.sheets!.some((x) => x.kind === 'type') && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Chip selected={!c.variantId} onPress={() => useApp.getState().setCharacterVariant(c.id, null)}>Principal</Chip>{system.sheets!.filter((x) => x.kind === 'type').map((x) => <Chip key={x.id} selected={c.variantId === x.id} onPress={() => useApp.getState().setCharacterVariant(c.id, x.id)}>{x.name}</Chip>)}</View>}
        {system.sheets!.some((x) => x.kind === 'expansion') && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{system.sheets!.filter((x) => x.kind === 'expansion').map((x) => <Chip key={x.id} icon="puzzle-outline" selected={(c.expansionIds ?? []).includes(x.id)} onPress={() => useApp.getState().toggleCharacterExpansion(c.id, x.id)}>{x.name}</Chip>)}</View>}
      </View>}
      {system
        ? <View style={{ gap: 16 }}>{characterSheets(system, c).map((r) => <View key={r.id}>{r.kind === 'expansion' && <Text variant="labelMedium" style={{ opacity: 0.7 }}>{r.name}</Text>}<SheetView template={r.template} values={c.values} readOnly={!canEdit} texts={c.texts} onText={(iid, t) => setCharacterText(c.id, iid, t)} canEditLocked={table?.gmId === meId || system.authorId === meId} onChange={(k, v) => setCharacterValue(c.id, k, v)} /></View>)}</View>
        : sheet ? <SheetView template={sheet.template} values={c.values} readOnly={!canEdit} texts={c.texts} onText={(iid, t) => setCharacterText(c.id, iid, t)} canEditLocked={c.ownerId === meId} onChange={(k, v) => setCharacterValue(c.id, k, v)} />
        : <Text>Sem sistema: escolha uma ficha avulsa abaixo ou vincule a uma mesa com sistema.</Text>}
      {!system && canEdit && <View style={{ gap: 6 }}><Text variant="labelMedium">Ficha avulsa</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Chip selected={!c.sheetId} onPress={() => useApp.getState().setCharacterSheet(c.id, null)}>Nenhuma</Chip>{sheets.map((x) => <Chip key={x.id} selected={c.sheetId === x.id} onPress={() => useApp.getState().setCharacterSheet(c.id, x.id)}>{x.name}</Chip>)}</View></View>}
    </View>
  );
}
