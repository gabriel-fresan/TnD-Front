import { useState } from 'react';
import { View } from 'react-native';
import { Button, Menu, Surface, Text } from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { isGm, useApp, userName } from '@td/core';
import { Empty, Screen, SegmentedButtons } from '../../src/components/ui';
import { WikiWorkspace } from '../../src/features/wiki/WikiWorkspace';
import { SheetView } from '../../src/components/SheetView';

export default function SystemScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const systems = useApp((s) => s.systems), users = useApp((s) => s.users), tables = useApp((s) => s.tables), meId = useApp((s) => s.meId);
  const setTableSystem = useApp((s) => s.setTableSystem);
  const [tab, setTab] = useState('wiki'); const [menu, setMenu] = useState(false);
  const s = systems.find((x) => x.id === id);
  if (!s) return <Screen title="Sistema" back><Empty>Sistema não encontrado.</Empty></Screen>;
  const gmTables = tables.filter((t) => isGm(t, meId));
  return (
    <Screen title={s.name} back>
      <Text variant="bodySmall">por {userName(users, s.authorId)}</Text>
      <Text>{s.summary}</Text>
      <Menu visible={menu} onDismiss={() => setMenu(false)} anchor={<Button mode="contained" disabled={!gmTables.length} onPress={() => setMenu(true)}>Usar numa mesa</Button>}>
        {gmTables.map((t) => <Menu.Item key={t.id} title={t.name} leadingIcon={t.systemId === s.id ? 'check' : undefined} onPress={() => { setTableSystem(t.id, s.id); setMenu(false); }} />)}
      </Menu>
      {s.authorId === meId && <Button onPress={() => router.push(`/creator/${s.id}`)}>Editar sistema</Button>}
      <SegmentedButtons value={tab} onValueChange={setTab} buttons={[{ value: 'wiki', label: 'Wiki' }, { value: 'sheet', label: 'Ficha' }]} />
      {tab === 'wiki' ? <View style={{ height: 600, borderRadius: 12, overflow: 'hidden' }}><WikiWorkspace scope={{ kind: 'system', id: s.id }} /></View> : <Surface elevation={1} style={{ padding: 12, borderRadius: 12 }}><SheetView template={s.template} values={{}} readOnly /></Surface>}
    </Screen>
  );
}
