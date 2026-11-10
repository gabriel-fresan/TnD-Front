import { useState } from 'react';
import { View } from 'react-native';
import { Card, Chip, IconButton, Text, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useApp, countFields } from '@td/core';
import { EmptyState, FormDialog, Screen, Select, SegmentedButtons } from '../../src/components/ui';

/** Criar → Fichas: avulsas (sem sistema) e as dos seus sistemas. */
export default function Sheets() {
  const router = useRouter();
  const meId = useApp((s) => s.meId), systems = useApp((s) => s.systems), saved = useApp((s) => s.savedSheets);
  const { createSheet, createSystem, deleteSheet } = useApp.getState();
  const mine = systems.filter((s) => s.authorId === meId), standalone = saved.filter((x) => x.ownerId === meId);
  const [open, setOpen] = useState(false); const [f, setF] = useState({ name: '', where: 'standalone', from: '' });
  const create = () => { const id = f.where === 'standalone' ? createSheet(f.name, f.from || null) : createSystem(f.name.trim(), ''); setOpen(false); setF({ name: '', where: 'standalone', from: '' }); router.push((f.where === 'standalone' ? `/sheets/${id}` : `/creator/sheet/${id}`) as never); };
  return (
    <Screen title="Fichas" subtitle="Avulsas ou parte de um sistema" back fab={{ label: 'Nova ficha', onPress: () => setOpen(true) }}>
      {standalone.length + mine.length === 0 && <EmptyState title="Nenhuma ficha ainda" body="Crie uma ficha avulsa ou uma que nasce dentro de um sistema." />}
      {standalone.map((x) => (
        <Card key={x.id} mode="outlined" onPress={() => router.push(`/sheets/${x.id}`)}>
          <Card.Content style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Text variant="titleMedium">{x.name}</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>{countFields(x.template)} campos</Text></View>
            <Chip compact>Avulsa</Chip><IconButton icon="delete-outline" accessibilityLabel="excluir ficha" onPress={() => deleteSheet(x.id)} />
          </Card.Content>
        </Card>
      ))}
      {mine.map((s) => (
        <Card key={s.id} mode="outlined" onPress={() => router.push(`/creator/sheet/${s.id}`)}>
          <Card.Content style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}><Text variant="titleMedium">Ficha de {s.name}</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>{countFields(s.template)} campos</Text></View>
            <Chip compact>Sistema</Chip>
          </Card.Content>
        </Card>
      ))}
      <FormDialog visible={open} title="Nova ficha" submitLabel="Criar" disabled={!f.name.trim()} onDismiss={() => setOpen(false)} onSubmit={create}>
        <TextInput mode="outlined" label="Nome" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
        <SegmentedButtons value={f.where} onValueChange={(v) => setF({ ...f, where: v })} buttons={[{ value: 'standalone', label: 'Avulsa' }, { value: 'system', label: 'Em novo sistema' }]} />
        {f.where === 'standalone' && <Select label="Começar a partir de" value={f.from} onChange={(v) => setF({ ...f, from: v })} options={[{ value: '', label: 'Ficha em branco' }, ...systems.filter((s) => s.published || s.authorId === meId).map((s) => ({ value: s.id, label: 'Ficha de ' + s.name }))]} />}
      </FormDialog>
    </Screen>
  );
}
