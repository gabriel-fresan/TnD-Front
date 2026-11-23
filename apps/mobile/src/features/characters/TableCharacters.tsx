import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Divider, IconButton, Menu, Snackbar, Surface, Text, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { Channel, CharacterKind, Table, can, charactersInChannel, countFields, useApp } from '@td/core';
import { Choice, EmptyState, Monogram, Select } from '../../components/ui';
import { useM3 } from '../../theme';

/** Personagens (ou NPCs) de um canal da mesa: criar com a ficha escolhida e abrir/mover os existentes. */
export function TableCharacters({ table, section, channel }: { table: Table; section: 'pc' | 'npc'; channel: Channel }) {
  const router = useRouter(); const { c } = useM3();
  const chars = useApp((s) => s.characters), users = useApp((s) => s.users), meId = useApp((s) => s.meId), systems = useApp((s) => s.systems);
  const createCharacter = useApp((s) => s.createCharacter), moveCharacter = useApp((s) => s.moveCharacter);
  const [mv, setMv] = useState<string | null>(null);
  const siblings = table.channels.filter((x) => x.kind === channel.kind && x.id !== channel.id);
  const gm = can(table, meId, 'npcs.manage'), seeNpcs = can(table, meId, 'npcs.view'), canPc = can(table, meId, 'chars.create');
  const system = systems.find((s) => s.id === table.systemId);
  const variants = (system?.sheets ?? []).filter((x) => x.kind === 'type');
  const [name, setName] = useState(''); const [kind, setKind] = useState<CharacterKind>('npc'); const [sheet, setSheet] = useState('');
  const [made, setMade] = useState<{ id: string; name: string } | null>(null);
  const allowed = section === 'npc' ? gm : canPc;
  const list = useMemo(() => charactersInChannel(chars, table, channel).filter((x) => x.kind === 'pc' || seeNpcs), [chars, table, channel, seeNpcs]);
  const items = list.filter((x) => (section === 'pc' ? x.kind === 'pc' : x.kind !== 'pc'));
  const create = () => {
    const n = name.trim(); if (!n || !allowed) return;
    const id = createCharacter({ name: n, kind: section === 'npc' ? kind : 'pc', tableId: table.id, systemId: table.systemId, channelId: channel.id, variantId: sheet || null });
    setName(''); setMade({ id, name: n });
  };
  return (
    <View style={{ gap: 14 }}>
      {!table.systemId && <Surface elevation={0} style={{ padding: 12, borderRadius: 16, backgroundColor: c.secondaryContainer }}><Text variant="bodySmall" style={{ color: c.onSecondaryContainer }}>Esta mesa ainda não tem sistema; as fichas ficam vazias até o mestre escolher um.</Text></Surface>}
      {allowed && (
        <Surface elevation={0} style={{ padding: 14, gap: 10, borderRadius: 24, backgroundColor: c.surfaceContainerLow }}>
          <Text variant="titleSmall">{section === 'npc' ? 'Novo NPC ou monstro' : 'Novo personagem'}</Text>
          <TextInput mode="outlined" dense label="Nome" value={name} onChangeText={setName} onSubmitEditing={create} returnKeyType="done" />
          {section === 'npc' && <Choice value={kind} onChange={(v) => setKind(v as CharacterKind)} options={[{ value: 'npc', label: 'NPC' }, { value: 'monster', label: 'Monstro' }]} />}
          {variants.length > 0 && <Select label="Ficha" value={sheet} onChange={setSheet} options={[{ value: '', label: `Principal (${countFields(system!.template)} campos)` }, ...variants.map((x) => ({ value: x.id, label: `${x.name} (${countFields(x.template)} campos)` }))]} />}
          <Button mode="contained" icon="plus" disabled={!name.trim()} onPress={create}>Criar</Button>
        </Surface>
      )}
      <Text variant="titleSmall" style={{ marginLeft: 4, opacity: 0.7 }}>{section === 'pc' ? 'Personagens dos jogadores' : 'NPCs e monstros · só cargos com permissão veem'}</Text>
      {items.length === 0 ? (
        <EmptyState title={section === 'pc' ? 'Nenhum personagem ainda' : 'Nenhum NPC ainda'} body={allowed ? 'Dê um nome acima e toque em Criar.' : section === 'pc' ? 'Quando os jogadores criarem personagens, eles aparecem aqui.' : 'O mestre ainda não adicionou NPCs neste canal.'} />
      ) : (
        <Surface elevation={0} style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: c.surfaceContainerLow }}>
          {items.map((x, i) => (
            <View key={x.id}>
              {i > 0 && <Divider style={{ marginLeft: 72 }} />}
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`abrir ${x.name}`} onPress={() => router.push(`/characters/${x.id}`)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
                  <Monogram seed={x.id} label={x.name} size={44} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="titleSmall" numberOfLines={1}>{x.name}</Text>
                    <Text variant="bodySmall" numberOfLines={1} style={{ opacity: 0.7 }}>{x.ownerId === meId ? 'Seu' : users.find((u) => u.id === x.ownerId)?.name}{x.kind !== 'pc' ? ` · ${x.kind === 'npc' ? 'NPC' : 'Monstro'}` : ''}</Text>
                  </View>
                </Pressable>
                {siblings.length > 0 && (gm || x.ownerId === meId) && <Menu visible={mv === x.id} onDismiss={() => setMv(null)} anchor={<IconButton icon="folder-move-outline" accessibilityLabel={`mover ${x.name}`} onPress={() => setMv(x.id)} />}>{siblings.map((s) => <Menu.Item key={s.id} title={`Mover para ${s.name}`} onPress={() => { moveCharacter(x.id, s.id); setMv(null); }} />)}</Menu>}
              </View>
            </View>
          ))}
        </Surface>
      )}
      <Snackbar visible={!!made} onDismiss={() => setMade(null)} duration={5000} action={{ label: 'Abrir ficha', onPress: () => { if (made) router.push(`/characters/${made.id}`); setMade(null); } }}>{made ? `“${made.name}” criado` : ''}</Snackbar>
    </View>
  );
}
