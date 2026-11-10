import { useLocalSearchParams } from 'expo-router';
import { useApp } from '@td/core';
import { Empty, Screen } from '../../src/components/ui';
import { SheetEditor } from '../../src/components/SheetEditor';

/** Editor de ficha avulsa em tela cheia (tem o próprio cabeçalho). */
export default function StandaloneSheet() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const sh = useApp((s) => s.savedSheets.find((x) => x.id === id)), meId = useApp((s) => s.meId);
  if (!sh || sh.ownerId !== meId) return <Screen title="Ficha" back><Empty>Ficha não encontrada.</Empty></Screen>;
  return <SheetEditor key={sh.id} standalone={sh} />;
}
