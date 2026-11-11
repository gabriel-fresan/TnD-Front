import { useEffect, useState } from 'react';
import { Box, IconButton } from '@mui/material';
import Remove from '@mui/icons-material/Remove';
import CropSquare from '@mui/icons-material/CropSquare';
import FilterNone from '@mui/icons-material/FilterNone';
import Close from '@mui/icons-material/Close';
import { useM3 } from '../theme';

interface TdDesktop { platform: string; minimize(): void; toggleMaximize(): void; close(): void; onState(cb: (s: { maximized: boolean }) => void): () => void }
export const desktop = (): TdDesktop | undefined => (typeof window !== 'undefined' ? (window as unknown as { tdDesktop?: TdDesktop }).tdDesktop : undefined);

/** Botões da janela no app desktop (a janela não tem moldura do sistema). Fica no canto direito do cabeçalho. */
export function WindowControls() {
  const { c } = useM3(); const d = desktop();
  const [max, setMax] = useState(false);
  useEffect(() => d?.onState((s) => setMax(s.maximized)), [d]);
  if (!d) return null;
  const b = { borderRadius: 1.5, width: 40, height: 32, color: c.onSurfaceVariant, '&:hover': { bgcolor: c.surfaceContainerHighest } } as const;
  return (
    <Box sx={{ display: 'flex', ml: 1, WebkitAppRegion: 'no-drag' }}>
      <IconButton aria-label="minimizar janela" onClick={d.minimize} sx={b}><Remove fontSize="small" /></IconButton>
      <IconButton aria-label={max ? 'restaurar janela' : 'maximizar janela'} onClick={d.toggleMaximize} sx={b}>{max ? <FilterNone sx={{ fontSize: 15 }} /> : <CropSquare sx={{ fontSize: 17 }} />}</IconButton>
      <IconButton aria-label="fechar janela" onClick={d.close} sx={{ ...b, '&:hover': { bgcolor: c.error, color: c.onError } }}><Close fontSize="small" /></IconButton>
    </Box>
  );
}

/** Região de arrastar a janela (só no app desktop); botões, links e campos continuam clicáveis. */
export const dragRegion = () => (desktop() ? { WebkitAppRegion: 'drag', '& button, & a, & input, & textarea, & [role="combobox"], & [role="button"], & [role="menuitem"]': { WebkitAppRegion: 'no-drag' } } as const : {});
