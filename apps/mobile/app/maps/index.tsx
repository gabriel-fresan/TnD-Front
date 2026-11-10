import { useState } from 'react';
import { Card, IconButton, Text, TextInput } from 'react-native-paper';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp } from '@td/core';
import { EmptyState, FormDialog, Screen, Select } from '../../src/components/ui';

/** Criar → Mapas: biblioteca pessoal de mapas, que dá para carregar em qualquer mesa. */
export default function Maps() {
  const router = useRouter();
  const meId = useApp((s) => s.meId), maps = useApp((s) => s.savedMaps), systems = useApp((s) => s.systems);
  const { createLibraryMap, deleteLibraryMap } = useApp.getState();
  const [open, setOpen] = useState(false); const [f, setF] = useState({ name: '', systemId: '' });
  const mine = maps.filter((m) => m.ownerId === meId);
  return (
    <Screen title="Mapas" subtitle="Sua biblioteca de mapas" back fab={{ label: 'Novo mapa', onPress: () => setOpen(true) }}>
      {mine.length === 0 ? <EmptyState title="Nenhum mapa ainda" body="Crie um mapa aqui ou salve o mapa de uma sessão na biblioteca." /> : mine.map((m) => (
        <Card key={m.id} mode="outlined" onPress={() => router.push(`/maps/${m.id}`)}>
          <Card.Content style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Text variant="titleMedium">{m.name}</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>{systems.find((s) => s.id === m.systemId)?.name ?? 'Sem sistema'} · {new Date(m.updatedAt).toLocaleDateString('pt-BR')}</Text></View>
            <IconButton icon="delete-outline" accessibilityLabel="excluir mapa" onPress={() => deleteLibraryMap(m.id)} />
          </Card.Content>
        </Card>
      ))}
      <FormDialog visible={open} title="Novo mapa" submitLabel="Criar" disabled={!f.name.trim()} onDismiss={() => setOpen(false)}
        onSubmit={() => { const id = createLibraryMap(f.name.trim(), f.systemId || null); setOpen(false); setF({ name: '', systemId: '' }); router.push(`/maps/${id}`); }}>
        <TextInput mode="outlined" label="Nome" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
        <Select label="Sistema" value={f.systemId} onChange={(v) => setF({ ...f, systemId: v })} options={[{ value: '', label: '(nenhum)' }, ...systems.map((s) => ({ value: s.id, label: s.name }))]} />
      </FormDialog>
    </Screen>
  );
}
