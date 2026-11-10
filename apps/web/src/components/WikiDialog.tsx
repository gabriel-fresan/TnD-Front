import { useMemo, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { useApp } from '@td/core';
import { WikiView } from '../features/wiki/WikiView';

/** Popup com uma página de wiki (campos de ficha linkados). */
export function WikiDialog({ pageId, onClose }: { pageId: string | null; onClose: () => void }) {
  const pages = useApp((s) => s.pages);
  const [stack, setStack] = useState<string[]>([]);
  const current = stack.at(-1) ?? pageId;
  const page = pages.find((p) => p.id === current);
  const scoped = useMemo(() => pages.filter((p) => page && p.scope.id === page.scope.id && p.status === 'published'), [pages, page]);
  const close = () => { setStack([]); onClose(); };
  return (
    <Dialog open={!!pageId} onClose={close} fullWidth maxWidth="sm">
      <DialogTitle>{page?.title ?? 'Página não encontrada'}</DialogTitle>
      <DialogContent>{page && <WikiView body={page.body} pages={scoped} onOpen={(id) => setStack((s) => [...s, id])} />}</DialogContent>
      <DialogActions>{stack.length > 0 && <Button onClick={() => setStack((s) => s.slice(0, -1))}>Voltar</Button>}<Button onClick={close}>Fechar</Button></DialogActions>
    </Dialog>
  );
}
