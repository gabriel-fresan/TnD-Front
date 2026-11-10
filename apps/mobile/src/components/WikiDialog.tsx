import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import { Button, Dialog, Portal } from 'react-native-paper';
import { useApp } from '@td/core';
import { WikiView } from '../features/wiki/WikiView';

export function WikiDialog({ pageId, onClose }: { pageId: string | null; onClose: () => void }) {
  const pages = useApp((s) => s.pages);
  const [stack, setStack] = useState<string[]>([]);
  const current = stack.at(-1) ?? pageId;
  const page = pages.find((p) => p.id === current);
  const scoped = useMemo(() => pages.filter((p) => page && p.scope.id === page.scope.id && p.status === 'published'), [pages, page]);
  const close = () => { setStack([]); onClose(); };
  return (
    <Portal>
      <Dialog visible={!!pageId} onDismiss={close} style={{ maxHeight: '80%' }}>
        <Dialog.Title>{page?.title ?? 'Página não encontrada'}</Dialog.Title>
        <Dialog.ScrollArea style={{ paddingHorizontal: 16 }}><ScrollView contentContainerStyle={{ paddingVertical: 12 }}>{page && <WikiView body={page.body} pages={scoped} onOpen={(id) => setStack((s) => [...s, id])} />}</ScrollView></Dialog.ScrollArea>
        <Dialog.Actions>{stack.length > 0 && <Button onPress={() => setStack((s) => s.slice(0, -1))}>Voltar</Button>}<Button onPress={close}>Fechar</Button></Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
