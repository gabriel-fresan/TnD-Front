import { useLocalSearchParams } from 'expo-router';
import { useApp } from '@td/core';
import { Empty, Screen } from '../../src/components/ui';
import { MapScreen } from '../../src/features/session/SessionPanel';

export default function MapEditor() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const map = useApp((s) => s.savedMaps.find((m) => m.id === id)), meId = useApp((s) => s.meId);
  if (!map || map.ownerId !== meId) return <Screen title="Mapa" back><Empty>Mapa não encontrado.</Empty></Screen>;
  return <MapScreen libId={map.id} libName={map.name} />;
}
