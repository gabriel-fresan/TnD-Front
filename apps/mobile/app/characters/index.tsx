import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Card, Chip, Text, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { Character, System, useApp, templateFields } from '@td/core';
import { Cover, EmptyState, FormDialog, Grid, Monogram, Screen, Select } from '../../src/components/ui';

const topStats = (c: Character, system?: System) => !system ? [] : templateFields(system.template).flatMap((b) => (b.type === 'number' && c.values[b.key] !== undefined && c.values[b.key] !== '' ? [{ label: b.label.split(' ')[0], value: c.values[b.key] as number }] : [])).slice(0, 3);

export default function Characters() {
  const router = useRouter();
  const chars = useApp((s) => s.characters), tables = useApp((s) => s.tables), systems = useApp((s) => s.systems), meId = useApp((s) => s.meId), createCharacter = useApp((s) => s.createCharacter);
  const mine = useMemo(() => chars.filter((c) => c.ownerId === meId && c.kind === 'pc'), [chars, meId]);
  const [filter, setFilter] = useState('all'); const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', tableId: '', systemId: '', sheet: '' });
  const savedSheets = useApp((s) => s.savedSheets);
  const myTables = tables.filter((t) => t.members.some((m) => m.userId === meId));
  const shown = mine.filter((c) => filter === 'all' || (filter === 'free' ? !c.tableId : c.tableId === filter));
  const sys = f.tableId ? tables.find((t) => t.id === f.tableId)?.systemId ?? '' : f.systemId;
  const sysPick = systems.find((x) => x.id === sys);
  const variants = (sysPick?.sheets ?? []).filter((x) => x.kind === 'type');
  const loose = savedSheets.filter((x) => x.ownerId === meId || x.published);
  const nf = (t: Parameters<typeof templateFields>[0]) => templateFields(t).length;
  return (
    <Screen title="Personagens" back fab={{ label: 'Novo personagem', onPress: () => setOpen(true) }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip selected={filter === 'all'} showSelectedCheck={false} onPress={() => setFilter('all')}>Todos</Chip>
        <Chip selected={filter === 'free'} showSelectedCheck={false} onPress={() => setFilter('free')}>Avulsos</Chip>
        {myTables.map((t) => <Chip key={t.id} selected={filter === t.id} showSelectedCheck={false} onPress={() => setFilter(t.id)}>{t.name}</Chip>)}
      </ScrollView>
      {shown.length === 0 ? <EmptyState title="Nenhum personagem" /> : (
        <Grid>{shown.map((c) => {
          const s = systems.find((x) => x.id === (tables.find((t) => t.id === c.tableId)?.systemId ?? c.systemId)); const stats = topStats(c, s);
          return (
            <Card key={c.id} mode="outlined" onPress={() => router.push(`/characters/${c.id}`)}>
              <Card.Content style={{ alignItems: 'center', paddingVertical: 16, gap: 6 }}>
                <Monogram seed={c.id} label={c.name} size={64} />
                <Text variant="titleSmall" numberOfLines={1}>{c.name}</Text>
                <Text variant="bodySmall" numberOfLines={1} style={{ opacity: 0.7 }}>{tables.find((t) => t.id === c.tableId)?.name ?? 'Avulso'}</Text>
                {stats.length > 0 && <View style={{ flexDirection: 'row', gap: 12 }}>{stats.map((x) => <View key={x.label} style={{ alignItems: 'center' }}><Text variant="titleMedium">{x.value}</Text><Text variant="labelSmall" style={{ opacity: 0.7 }}>{x.label}</Text></View>)}</View>}
              </Card.Content>
            </Card>
          );
        })}</Grid>
      )}
      <FormDialog visible={open} title="Novo personagem" submitLabel="Criar" disabled={!f.name.trim()} onDismiss={() => setOpen(false)}
        onSubmit={() => { const id = createCharacter({ name: f.name.trim(), kind: 'pc', tableId: f.tableId || null, systemId: sys || null, variantId: f.sheet.startsWith('v:') ? f.sheet.slice(2) : null, sheetId: !sysPick && f.sheet.startsWith('s:') ? f.sheet.slice(2) : null }); setOpen(false); setF({ name: '', tableId: '', systemId: '', sheet: '' }); router.push(`/characters/${id}`); }}>
        <TextInput mode="outlined" label="Nome" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
        <Select label="Mesa" value={f.tableId} onChange={(v) => setF({ ...f, tableId: v, sheet: '' })} options={[{ value: '', label: 'Avulso (sem mesa)' }, ...myTables.map((t) => ({ value: t.id, label: t.name }))]} />
        {!f.tableId && <Select label="Sistema" value={f.systemId} onChange={(v) => setF({ ...f, systemId: v, sheet: '' })} options={[{ value: '', label: '(nenhum)' }, ...systems.filter((s) => s.published).map((s) => ({ value: s.id, label: s.name }))]} />}
        {sysPick ? <Select label="Ficha" value={f.sheet} onChange={(v) => setF({ ...f, sheet: v })} options={[{ value: '', label: `Principal — ${sysPick.name} (${nf(sysPick.template)} campos)` }, ...variants.map((x) => ({ value: `v:${x.id}`, label: `${x.name} (${nf(x.template)} campos)` }))]} />
          : <Select label="Ficha" value={f.sheet} onChange={(v) => setF({ ...f, sheet: v })} options={[{ value: '', label: '(nenhuma por enquanto)' }, ...loose.map((x) => ({ value: `s:${x.id}`, label: `${x.name} (${nf(x.template)} campos)${x.ownerId === meId ? '' : ' · comunidade'}` }))]} />}
      </FormDialog>
    </Screen>
  );
}
