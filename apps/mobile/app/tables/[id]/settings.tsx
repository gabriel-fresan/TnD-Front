import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useLocalSearchParams } from 'expo-router';
import { can, isMember, useApp } from '@td/core';
import { Empty, Screen, SegmentedButtons } from '../../../src/components/ui';
import { TableSettings } from '../../../src/features/tables/TableSettings';
import { ChannelEditor } from '../../../src/features/tables/ChannelEditor';
import { Members, Roles } from '../../../src/features/tables/MembersPanel';
import { LibraryManager } from '../../../src/components/LibraryManager';

/** Configurações da mesa (fora da lista de canais): geral, canais, membros e cargos. */
export default function TableSettingsScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const table = useApp((s) => s.tables.find((t) => t.id === id)), meId = useApp((s) => s.meId);
  const [sec, setSec] = useState('geral');
  if (!table || !isMember(table, meId)) return <Screen title="Configurações" back><Empty>Mesa não encontrada.</Empty></Screen>;
  const manage = can(table, meId, 'members.manage');
  return (
    <Screen title="Configurações" subtitle={table.name} back>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <SegmentedButtons value={sec} onValueChange={setSec} buttons={[{ value: 'geral', label: 'Geral' }, { value: 'canais', label: 'Canais' }, { value: 'membros', label: 'Membros' }, { value: 'cargos', label: 'Cargos' }, { value: 'lib', label: 'Emojis e sons' }]} />
      </ScrollView>
      {sec === 'geral' && <TableSettings table={table} />}
      {sec === 'canais' && (can(table, meId, 'channels.manage') ? <ChannelEditor table={table} /> : <Empty>Seu cargo não pode gerenciar canais.</Empty>)}
      {sec === 'membros' && <View style={{ gap: 8 }}><Text variant="bodySmall" style={{ opacity: 0.7 }}>{manage ? 'Atribua cargos e remova membros.' : 'Você pode ver, mas não editar.'}</Text><Members table={table} manage={manage} /></View>}
      {sec === 'lib' && <LibraryManager target={{ kind: 'table', id: table.id }} items={table.library} canEdit={can(table, meId, 'library.manage')} intro="Emojis e sons exclusivos desta mesa (além dos do sistema e dos pessoais). Quem pode usar cada tipo é definido nos cargos." />}
      {sec === 'cargos' && <View style={{ gap: 8 }}><Text variant="bodySmall" style={{ opacity: 0.7 }}>A ordem é a hierarquia.{!manage ? ' Você pode ver, mas não editar.' : ''}</Text><Roles table={table} manage={manage} /></View>}
    </Screen>
  );
}
