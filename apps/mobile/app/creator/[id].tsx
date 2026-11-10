import { useState } from 'react';
import { Button, Chip, IconButton, List, Switch, Text, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useApp } from '@td/core';
import { Empty, Screen, SegmentedButtons } from '../../src/components/ui';
import { WikiWorkspace } from '../../src/features/wiki/WikiWorkspace';
import { AssetGrid } from '../../src/components/Assets';
import { LibraryManager } from '../../src/components/LibraryManager';

export default function SystemEditor() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const systems = useApp((s) => s.systems), meId = useApp((s) => s.meId), updateSystem = useApp((s) => s.updateSystem);
  const [tab, setTab] = useState('info');
  const [nm, setNm] = useState('');
  const router = useRouter();
  const { addAsset, removeAsset } = useApp.getState();
  const s = systems.find((x) => x.id === id);
  if (!s) return <Screen title="Sistema" back><Empty>Sistema não encontrado.</Empty></Screen>;
  if (s.authorId !== meId) return <Screen title={s.name} back><Empty>Apenas o autor pode editar este sistema.</Empty></Screen>;
  return (
    <Screen title={s.name} back>
      <SegmentedButtons value={tab} onValueChange={setTab} buttons={[{ value: 'info', label: 'Info' }, { value: 'wiki', label: 'Wiki' }, { value: 'sheet', label: 'Ficha' }, { value: 'assets', label: 'Recursos' }, { value: 'lib', label: 'Emojis' }]} />
      {tab === 'info' && <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Switch value={s.published} onValueChange={(v) => updateSystem(s.id, { published: v })} /><Text>Publicado no Explorar</Text></View>
        <TextInput mode="outlined" label="Nome" value={s.name} onChangeText={(v) => updateSystem(s.id, { name: v })} />
        <TextInput mode="outlined" label="Resumo" multiline numberOfLines={3} value={s.summary} onChangeText={(v) => updateSystem(s.id, { summary: v })} />
      </View>}
      {tab === 'wiki' && <View style={{ height: 600, borderRadius: 12, overflow: 'hidden' }}><WikiWorkspace scope={{ kind: 'system', id: s.id }} /></View>}
      {tab === 'sheet' && <View style={{ gap: 12 }}>
        <List.Item title="Ficha principal" description="Usada por todos os personagens" left={(p) => <List.Icon {...p} icon="card-account-details-outline" />} right={(p) => <List.Icon {...p} icon="pencil-ruler" />} onPress={() => router.push(`/creator/sheet/${s.id}`)} />
        {(s.sheets ?? []).map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <List.Item style={{ flex: 1 }} title={x.name} description={x.kind === 'type' ? 'Tipo — substitui a principal' : 'Expansão — soma à ficha'} left={(p) => <List.Icon {...p} icon={x.kind === 'type' ? 'swap-horizontal' : 'puzzle-outline'} />} onPress={() => router.push({ pathname: '/creator/sheet/[id]', params: { id: s.id, s: x.id } })} />
            <IconButton icon={x.kind === 'type' ? 'puzzle-outline' : 'swap-horizontal'} accessibilityLabel="alternar entre tipo e expansão" onPress={() => useApp.getState().updateSystemSheet(s.id, x.id, { kind: x.kind === 'type' ? 'expansion' : 'type' })} />
            <IconButton icon="delete-outline" accessibilityLabel="excluir ficha" onPress={() => useApp.getState().deleteSystemSheet(s.id, x.id)} />
          </View>
        ))}
        <TextInput mode="outlined" dense label="Nome da nova ficha" value={nm} onChangeText={setNm} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button mode="contained-tonal" disabled={!nm.trim()} onPress={() => { const id = useApp.getState().addSystemSheet(s.id, nm, 'type', 'main'); setNm(''); router.push({ pathname: '/creator/sheet/[id]', params: { id: s.id, s: id } }); }}>Novo tipo</Button>
          <Button mode="contained-tonal" disabled={!nm.trim()} onPress={() => { const id = useApp.getState().addSystemSheet(s.id, nm, 'expansion'); setNm(''); router.push({ pathname: '/creator/sheet/[id]', params: { id: s.id, s: id } }); }}>Nova expansão</Button>
        </View>
      </View>}
      {tab === 'lib' && <LibraryManager target={{ kind: 'system', id: s.id }} items={s.library} canEdit intro="Emojis para o chat e sons para o soundboard, disponíveis para toda mesa que usar este sistema." />}
      {tab === 'assets' && <AssetGrid assets={s.assets} onAdd={(a) => addAsset({ kind: 'system', id: s.id }, a)} onRemove={(aid) => removeAsset({ kind: 'system', id: s.id }, aid)} />}
    </Screen>
  );
}
