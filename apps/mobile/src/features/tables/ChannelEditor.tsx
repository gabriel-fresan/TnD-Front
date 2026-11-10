import { useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, IconButton, Menu, Surface, Text, TextInput } from 'react-native-paper';
import { CHANNEL_KINDS, Channel, ChannelKind, Table, kindLabel, useApp } from '@td/core';
import { FormDialog } from '../../components/ui';
import { useM3 } from '../../theme';
import { CHANNEL_ICON } from './channelIcons';

function AccessDialog({ table, channel, onClose }: { table: Table; channel: Channel | null; onClose: () => void }) {
  const updateChannel = useApp((s) => s.updateChannel);
  const [d, setD] = useState<{ id: string; description: string; view: string[]; write: string[] } | null>(null);
  if (channel && d?.id !== channel.id) setD({ id: channel.id, description: channel.description ?? '', view: channel.access?.view ?? [], write: channel.access?.write ?? [] });
  const roles = table.roles.filter((r) => !r.locked);
  const toggle = (k: 'view' | 'write', id: string) => setD((x) => x && ({ ...x, [k]: x[k].includes(id) ? x[k].filter((i) => i !== id) : [...x[k], id] }));
  const group = (k: 'view' | 'write', title: string, help: string) => (
    <View style={{ gap: 6 }}><Text variant="titleSmall">{title}</Text><Text variant="bodySmall" style={{ opacity: 0.7 }}>{help}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{roles.map((r) => <Chip key={r.id} selected={!!d?.[k].includes(r.id)} showSelectedCheck={false} mode={d?.[k].includes(r.id) ? 'flat' : 'outlined'} onPress={() => toggle(k, r.id)}>{r.name}</Chip>)}</View></View>
  );
  return (
    <FormDialog visible={!!channel} title={`Acesso · ${channel?.name ?? ''}`} onDismiss={onClose}
      onSubmit={() => { if (channel && d) updateChannel(table.id, channel.id, { description: d.description.trim() || undefined, access: d.view.length || d.write.length ? { view: d.view, write: d.write } : undefined }); setD(null); onClose(); }}>
      <TextInput mode="outlined" dense label="Descrição (aparece na lista)" value={d?.description ?? ''} onChangeText={(v) => setD((x) => x && { ...x, description: v })} />
      {group('view', 'Quem pode ver', 'Nenhum cargo marcado = todos. O mestre sempre vê.')}
      {group('write', 'Quem pode escrever / agir', 'Chat: enviar · Mapa: editar · Wiki: editar ou propor · Voz: falar.')}
    </FormDialog>
  );
}

/** Editor de categorias e canais: criar, renomear, ordenar (setas), ocultar, restringir por cargo e excluir. */
export function ChannelEditor({ table }: { table: Table }) {
  const { c } = useM3();
  const s = useApp.getState();
  const [menu, setMenu] = useState<string | null>(null), [access, setAccess] = useState<Channel | null>(null), [newCat, setNewCat] = useState<string | null>(null);
  const used = (k: ChannelKind) => table.channels.some((ch) => ch.kind === k);
  return (
    <View style={{ gap: 12 }}>
      <Text variant="bodySmall" style={{ opacity: 0.7 }}>Crie vários mapas, vozes, wikis ou chats para grupos e mestres em paralelo. Use as setas para ordenar; a seta de um canal no topo/fim muda de categoria.</Text>
      {table.categories.map((cat, ci) => {
        const chs = table.channels.filter((ch) => ch.categoryId === cat.id);
        return (
          <Surface key={cat.id} elevation={1} style={{ borderRadius: 16, padding: 8, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TextInput dense style={{ flex: 1, backgroundColor: 'transparent' }} value={cat.name} onChangeText={(v) => s.renameCategory(table.id, cat.id, v)} accessibilityLabel={`nome da categoria ${cat.name}`} underlineColor="transparent" />
              <IconButton icon="arrow-up" size={18} disabled={ci === 0} accessibilityLabel={`subir categoria ${cat.name}`} onPress={() => s.moveCategory(table.id, cat.id, -1)} />
              <IconButton icon="arrow-down" size={18} disabled={ci === table.categories.length - 1} accessibilityLabel={`descer categoria ${cat.name}`} onPress={() => s.moveCategory(table.id, cat.id, 1)} />
              <IconButton icon="delete-outline" size={18} accessibilityLabel={`excluir categoria ${cat.name}`} onPress={() => s.deleteCategory(table.id, cat.id)} />
            </View>
            {chs.map((ch, i) => (
              <View key={ch.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceContainerHighest, borderRadius: 12, paddingLeft: 8 }}>
                <IconButton icon={CHANNEL_ICON[ch.kind]} size={18} disabled style={{ margin: 0 }} />
                <View style={{ flex: 1 }}><TextInput dense style={{ backgroundColor: 'transparent', height: 40 }} value={ch.name} onChangeText={(v) => s.updateChannel(table.id, ch.id, { name: v })} accessibilityLabel={`nome do canal ${ch.name}`} underlineColor="transparent" /><Text variant="labelSmall" style={{ opacity: 0.6, marginLeft: 12 }}>{kindLabel(ch.kind)}</Text></View>
                <IconButton icon={ch.hidden ? 'eye-off-outline' : 'eye-outline'} size={18} accessibilityLabel={`${ch.hidden ? 'mostrar' : 'ocultar'} ${ch.name}`} onPress={() => s.updateChannel(table.id, ch.id, { hidden: !ch.hidden })} />
                <IconButton icon={ch.access?.view?.length || ch.access?.write?.length ? 'lock-outline' : 'lock-open-outline'} size={18} accessibilityLabel={`acesso de ${ch.name}`} onPress={() => setAccess(ch)} />
                <IconButton icon="arrow-up" size={18} disabled={ci === 0 && i === 0} accessibilityLabel={`subir ${ch.name}`} onPress={() => s.moveChannel(table.id, ch.id, -1)} />
                <IconButton icon="arrow-down" size={18} disabled={ci === table.categories.length - 1 && i === chs.length - 1} accessibilityLabel={`descer ${ch.name}`} onPress={() => s.moveChannel(table.id, ch.id, 1)} />
                <IconButton icon="delete-outline" size={18} accessibilityLabel={`excluir ${ch.name}`} onPress={() => s.deleteChannel(table.id, ch.id)} />
              </View>
            ))}
            <Menu visible={menu === cat.id} onDismiss={() => setMenu(null)} anchor={<Button icon="plus" onPress={() => setMenu(cat.id)} style={{ alignSelf: 'flex-start' }}>Canal</Button>}>
              {CHANNEL_KINDS.map((k) => <Menu.Item key={k.kind} disabled={!k.multiple && used(k.kind)} title={`${k.label}${!k.multiple && used(k.kind) ? ' (já existe)' : ''}`} onPress={() => { s.addChannel({ tableId: table.id, categoryId: cat.id, kind: k.kind, name: k.label }); setMenu(null); }} />)}
            </Menu>
          </Surface>
        );
      })}
      <Button mode="outlined" icon="plus" onPress={() => setNewCat('')}>Nova categoria</Button>
      <FormDialog visible={newCat !== null} title="Nova categoria" submitLabel="Criar" disabled={!newCat?.trim()} onDismiss={() => setNewCat(null)} onSubmit={() => { s.addCategory(table.id, newCat!.trim()); setNewCat(null); }}>
        <TextInput mode="outlined" label="Nome" value={newCat ?? ''} onChangeText={setNewCat} autoFocus />
      </FormDialog>
      <AccessDialog table={table} channel={access} onClose={() => setAccess(null)} />
    </View>
  );
}
