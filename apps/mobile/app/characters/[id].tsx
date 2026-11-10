import { View } from 'react-native';
import { Button, Chip, Surface, Text, TextInput } from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { characterSheets, useApp } from '@td/core';
import { Empty, Screen } from '../../src/components/ui';
import { CharacterSheetBody } from '../../src/features/characters/CharacterSheetBody';

export default function CharacterScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const chars = useApp((s) => s.characters), systems = useApp((s) => s.systems), tables = useApp((s) => s.tables), meId = useApp((s) => s.meId);
  const { setCharacterValue, renameCharacter, deleteCharacter, setCharacterText } = useApp.getState();
  const c = chars.find((x) => x.id === id);
  if (!c) return <Screen title="Personagem" back><Empty>Personagem não encontrado.</Empty></Screen>;
  const table = tables.find((t) => t.id === c.tableId);
  const canEdit = c.ownerId === meId || table?.gmId === meId;
  const system = systems.find((s) => s.id === (table?.systemId ?? c.systemId));
  const sheets = useApp.getState().savedSheets.filter((x) => x.ownerId === meId);
  const sheet = !system ? useApp.getState().savedSheets.find((x) => x.id === c.sheetId) : undefined;
  return (
    <Screen title={c.name} back>
      <Text variant="bodySmall">{c.kind === 'pc' ? 'Personagem' : c.kind === 'npc' ? 'NPC' : 'Monstro'} · {table?.name ?? 'Avulso'} · {system?.name ?? 'sem sistema'}</Text>
      <Surface elevation={1} style={{ padding: 12, borderRadius: 12, gap: 12 }}>
        {canEdit && <TextInput mode="outlined" dense label="Nome" value={c.name} onChangeText={(v) => renameCharacter(c.id, v)} />}
        <CharacterSheetBody id={c.id} />
      </Surface>
      {canEdit && <Button textColor="red" onPress={() => { deleteCharacter(c.id); router.back(); }}>Excluir</Button>}
    </Screen>
  );
}
