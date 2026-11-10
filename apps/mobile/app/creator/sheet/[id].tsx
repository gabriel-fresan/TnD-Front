import { useLocalSearchParams } from 'expo-router';
import { useApp } from '@td/core';
import { Empty, Screen } from '../../../src/components/ui';
import { SheetEditor } from '../../../src/components/SheetEditor';

/** Editor de ficha do sistema em tela cheia (tem o próprio cabeçalho). */
export default function SheetEditorScreen() {
  const { id = '', s: sheetId } = useLocalSearchParams<{ id: string; s?: string }>();
  const systems = useApp((s) => s.systems), meId = useApp((s) => s.meId);
  const s = systems.find((x) => x.id === id);
  if (!s) return <Screen title="Ficha" back><Empty>Sistema não encontrado.</Empty></Screen>;
  if (s.authorId !== meId) return <Screen title={s.name} back><Empty>Apenas o autor pode editar a ficha.</Empty></Screen>;
  return <SheetEditor key={s.id + (sheetId ?? '')} system={s} sheetId={sheetId} />;
}
