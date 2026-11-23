import { Pressable, View } from 'react-native';
import { Icon, Surface, Text } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useApp } from '@td/core';
import { Screen } from '../../src/components/ui';
import { useM3 } from '../../src/theme';

/** Criar: tudo que você cria, num só lugar. */
export default function Creator() {
  const router = useRouter(); const { c } = useM3();
  const meId = useApp((s) => s.meId), chars = useApp((s) => s.characters), notes = useApp((s) => s.notes), systems = useApp((s) => s.systems), maps = useApp((s) => s.savedMaps);
  const items = [
    { t: 'Personagens', d: `${chars.filter((c) => c.ownerId === meId && c.kind === 'pc').length} personagens`, i: 'account-outline', to: '/characters' },
    { t: 'Notas', d: `${notes.filter((n) => n.ownerId === meId).length} notas`, i: 'note-text-outline', to: '/notes' },
    { t: 'Fichas', d: 'Editor visual de fichas dos seus sistemas', i: 'card-account-details-outline', to: '/sheets' },
    { t: 'Sistemas', d: `${systems.filter((s) => s.authorId === meId).length} sistemas`, i: 'book-open-page-variant-outline', to: '/my-systems' },
    { t: 'Mapas', d: `${maps.filter((m) => m.ownerId === meId).length} mapas salvos`, i: 'map-outline', to: '/maps' },
  ];
  return (
    <Screen title="Criar" large>
      <View style={{ gap: 10 }}>
        {items.map((x) => (
          <Pressable key={x.t} accessibilityRole="button" accessibilityLabel={x.t} onPress={() => router.push(x.to as never)} android_ripple={{ color: c.outlineVariant }}>
            <Surface elevation={0} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 20, backgroundColor: c.surfaceContainer }}>
              <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: c.secondaryContainer, alignItems: 'center', justifyContent: 'center' }}><Icon source={x.i} size={26} color={c.onSecondaryContainer} /></View>
              <View style={{ flex: 1, minWidth: 0 }}><Text variant="titleMedium">{x.t}</Text><Text variant="bodySmall" numberOfLines={2} style={{ opacity: 0.7 }}>{x.d}</Text></View>
              <Icon source="chevron-right" size={22} color={c.onSurfaceVariant} />
            </Surface>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}
