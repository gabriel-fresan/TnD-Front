import { useState } from 'react';
import { View } from 'react-native';
import { Card, Chip, Text, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useApp, countFields } from '@td/core';
import { Cover, EmptyState, FormDialog, Screen } from '../src/components/ui';

export default function MySystems() {
  const router = useRouter();
  const systems = useApp((s) => s.systems), pages = useApp((s) => s.pages), meId = useApp((s) => s.meId), createSystem = useApp((s) => s.createSystem);
  const [open, setOpen] = useState(false); const [f, setF] = useState({ name: '', summary: '' });
  const mine = systems.filter((s) => s.authorId === meId);
  return (
    <Screen title="Sistemas" subtitle="Wikis, fichas e recursos" back fab={{ label: 'Novo sistema', onPress: () => setOpen(true) }}>
      {mine.length === 0 ? <EmptyState title="Você ainda não criou nenhum sistema" body="Comece com uma ficha em branco e vá adicionando campos, páginas e recursos." /> : mine.map((s) => (
        <Card key={s.id} mode="outlined" style={{ overflow: 'hidden' }} onPress={() => router.push(`/creator/${s.id}`)}>
          <Cover seed={s.id} height={72} />
          <Card.Content style={{ paddingVertical: 12, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text variant="titleMedium" style={{ flex: 1 }}>{s.name}</Text><Chip compact selected={s.published} showSelectedCheck={false}>{s.published ? 'Publicado' : 'Rascunho'}</Chip></View>
            <Text variant="bodySmall" style={{ opacity: 0.7 }}>{pages.filter((p) => p.scope.kind === 'system' && p.scope.id === s.id).length} páginas · {countFields(s.template)} campos · {s.assets.length} recursos</Text>
          </Card.Content>
        </Card>
      ))}
      <FormDialog visible={open} title="Novo sistema" submitLabel="Criar" disabled={!f.name.trim()} onDismiss={() => setOpen(false)}
        onSubmit={() => { const id = createSystem(f.name.trim(), f.summary); setOpen(false); setF({ name: '', summary: '' }); router.push(`/creator/${id}`); }}>
        <TextInput mode="outlined" label="Nome" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
        <TextInput mode="outlined" label="Resumo" multiline numberOfLines={3} value={f.summary} onChangeText={(v) => setF({ ...f, summary: v })} />
      </FormDialog>
    </Screen>
  );
}
