import { useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, Divider, List, Surface, Switch, Text, TextInput } from 'react-native-paper';
import { SegmentedButtons } from '../../components/ui';
import { PERMISSIONS, Table, can, topRole, useApp, userName } from '@td/core';

export function Roles({ table, manage }: { table: Table; manage: boolean }) {
  const { createRole, updateRole, deleteRole, moveRole } = useApp.getState();
  const [sel, setSel] = useState(table.roles[2]?.id ?? table.roles[0].id);
  const role = table.roles.find((r) => r.id === sel) ?? table.roles[0];
  const locked = !!role.locked || !manage;
  const groups = Array.from(new Set(PERMISSIONS.map((p) => p.group)));
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {table.roles.map((r) => <Chip key={r.id} selected={r.id === role.id} showSelectedCheck={false} icon={r.locked ? 'lock-outline' : undefined} onPress={() => setSel(r.id)} style={{ borderColor: r.color }} mode="outlined">{r.name}</Chip>)}
        {manage && <Chip icon="plus" onPress={() => setSel(createRole(table.id, 'Novo cargo'))}>Novo cargo</Chip>}
      </View>
      <Surface elevation={1} style={{ padding: 12, borderRadius: 12, gap: 8 }}>
        <TextInput mode="outlined" dense label="Nome do cargo" value={role.name} disabled={locked} onChangeText={(v) => updateRole(table.id, role.id, { name: v })} />
        {role.locked && <Text variant="bodySmall">Dono da mesa: todas as permissões, sempre no topo.</Text>}
        {!role.locked && manage && (
          <View style={{ flexDirection: 'row' }}>
            <Button icon="arrow-up" onPress={() => moveRole(table.id, role.id, -1)}>Subir</Button><Button icon="arrow-down" onPress={() => moveRole(table.id, role.id, 1)}>Descer</Button>
            <Button textColor="red" onPress={() => { deleteRole(table.id, role.id); setSel(table.roles[2]?.id ?? table.roles[0].id); }}>Excluir</Button>
          </View>
        )}
        {groups.map((g) => (
          <View key={g}>
            <Text variant="labelMedium" style={{ marginTop: 8 }}>{g}</Text>
            {PERMISSIONS.filter((p) => p.group === g).map((p) => (
              <List.Item key={p.id} title={p.label} description={p.help} right={() => <Switch value={role.permissions.includes(p.id)} disabled={locked}
                onValueChange={(on) => updateRole(table.id, role.id, { permissions: on ? [...role.permissions, p.id] : role.permissions.filter((x) => x !== p.id) })} />} />
            ))}
          </View>
        ))}
      </Surface>
    </View>
  );
}

export function Members({ table, manage }: { table: Table; manage: boolean }) {
  const users = useApp((s) => s.users), meId = useApp((s) => s.meId);
  const { setMemberRoles, removeMember } = useApp.getState();
  return (
    <Surface elevation={1} style={{ borderRadius: 12 }}>
      {table.members.map((m, i) => {
        const owner = m.userId === table.gmId;
        return (
          <View key={m.userId}>
            {i > 0 && <Divider />}
            <View style={{ padding: 12, gap: 6 }}>
              <Text style={{ color: topRole(table, m.userId)?.color, fontWeight: '600' }}>{userName(users, m.userId)}{owner ? ' · Dono' : ''}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {owner && <Chip compact>Mestre</Chip>}
                {table.roles.filter((r) => !r.locked).map((r) => {
                  const on = m.roleIds.includes(r.id);
                  return <Chip key={r.id} compact selected={on} showSelectedCheck={false} disabled={owner || !manage} mode={on ? 'flat' : 'outlined'} onPress={() => setMemberRoles(table.id, m.userId, on ? m.roleIds.filter((x) => x !== r.id) : [...m.roleIds, r.id])}>{r.name}</Chip>;
                })}
              </View>
              {manage && !owner && m.userId !== meId && <Button compact textColor="red" onPress={() => removeMember(table.id, m.userId)} style={{ alignSelf: 'flex-start' }}>Remover</Button>}
            </View>
          </View>
        );
      })}
    </Surface>
  );
}

export function MembersPanel({ table }: { table: Table }) {
  const meId = useApp((s) => s.meId);
  const manage = can(table, meId, 'members.manage');
  const [tab, setTab] = useState('members');
  return (
    <View style={{ gap: 12 }}>
      <Text variant="bodySmall">Os cargos definem o que cada pessoa pode fazer. A ordem é a hierarquia.{!manage ? ' Você pode ver, mas não editar.' : ''}</Text>
      <SegmentedButtons value={tab} onValueChange={setTab} buttons={[{ value: 'members', label: `Membros (${table.members.length})` }, { value: 'roles', label: `Cargos (${table.roles.length})` }]} />
      {tab === 'members' ? <Members table={table} manage={manage} /> : <Roles table={table} manage={manage} />}
    </View>
  );
}
