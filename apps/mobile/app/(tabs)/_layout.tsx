import { Tabs } from 'expo-router';
import { BottomNavigation, Icon } from 'react-native-paper';
import { ColorValue } from 'react-native';
import { friendsOf, useApp } from '@td/core';

const icon = (name: string, outline = `${name}-outline`) => ({ color, focused }: { color: ColorValue; focused: boolean }) => <Icon source={focused ? name : outline} size={24} color={String(color)} />;

/** Barra de navegação M3 (indicador em pílula) no lugar da barra padrão. */
export default function TabsLayout() {
  // badges como no trilho da web: convites de mesa no Início e pedidos de amizade no Social
  const invites = useApp((s) => s.tables.filter((t) => t.invites.some((i) => i.userId === s.meId && i.status === 'pending')).length);
  const requests = useApp((s) => friendsOf(s.friendships, s.meId).incoming.length);
  const badge: Record<string, number> = { index: invites, social: requests };
  return (
    <Tabs screenOptions={{ headerShown: false }}
      tabBar={({ state, descriptors, insets, navigateToTab }) => (
        <BottomNavigation.Bar navigationState={state as never} safeAreaInsets={insets}
          onTabPress={({ route }) => navigateToTab(route.key)}
          renderIcon={({ route, focused, color }) => descriptors[route.key].options.tabBarIcon?.({ focused, color, size: 24 }) ?? null}
          getBadge={({ route }) => badge[(route as unknown as { name: string }).name] || undefined}
          getLabelText={({ route }) => String(descriptors[route.key].options.title ?? route.key)} />
      )}>
      <Tabs.Screen name="index" options={{ title: 'Início', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="social" options={{ title: 'Social', tabBarIcon: icon('forum') }} />
      <Tabs.Screen name="marketplace" options={{ title: 'Explorar', tabBarIcon: icon('earth', 'earth') }} />
      <Tabs.Screen name="creator" options={{ title: 'Criar', tabBarIcon: icon('draw-pen', 'draw-pen') }} />
      <Tabs.Screen name="me" options={{ title: 'Conta', tabBarIcon: icon('account-circle') }} />
    </Tabs>
  );
}
