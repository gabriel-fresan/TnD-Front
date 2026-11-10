import { Box, Typography } from '@mui/material';
import { Inline, WikiPage, findPageByTitle, parseWiki } from '@td/core';
import { useM3 } from '../../theme';

/** Renderiza markdown estilo Obsidian. `onCreate` é chamado ao clicar num [[link]] inexistente. */
export function WikiView({ body, pages, onOpen, onCreate }: { body: string; pages: WikiPage[]; onOpen: (id: string) => void; onCreate?: (title: string) => void }) {
  const { c } = useM3();
  const render = (parts: Inline[]) => parts.map((p, i) => {
    switch (p.t) {
      case 'text': return <span key={i}>{p.v}</span>;
      case 'b': return <b key={i}>{p.v}</b>;
      case 'i': return <i key={i}>{p.v}</i>;
      case 'code': return <code key={i} style={{ background: c.surfaceContainerHighest, padding: '1px 5px', borderRadius: 4, fontSize: '0.9em' }}>{p.v}</code>;
      case 'tag': return <Box key={i} component="span" sx={{ px: 0.75, py: 0.125, mx: 0.25, borderRadius: 4, bgcolor: c.secondaryContainer, color: c.onSecondaryContainer, fontSize: '0.85em' }}>#{p.v}</Box>;
      case 'link': {
        const target = findPageByTitle(pages, p.title);
        return <Box key={i} component="a" role="link" tabIndex={0} onClick={() => (target ? onOpen(target.id) : onCreate?.(p.title))} onKeyDown={(e: React.KeyboardEvent) => e.key === 'Enter' && (target ? onOpen(target.id) : onCreate?.(p.title))}
          title={target ? undefined : 'Nota inexistente — clique para criar'} sx={{ cursor: 'pointer', color: target ? c.primary : c.onSurfaceVariant, textDecoration: target ? 'none' : 'underline dashed', '&:hover': { textDecoration: 'underline' } }}>{p.label}</Box>;
      }
    }
  });
  return (
    <Box>
      {parseWiki(body).map((b, i) => {
        if (b.kind === 'hr') return <Box key={i} component="hr" sx={{ border: 0, borderTop: `1px solid ${c.outlineVariant}`, my: 2 }} />;
        if (b.kind === 'h') return <Typography key={i} variant={b.level === 1 ? 'h5' : b.level === 2 ? 'h6' : 'subtitle1'} sx={{ mt: i ? 3 : 0, mb: 1, fontWeight: 500 }}>{render(b.inline)}</Typography>;
        if (b.kind === 'quote') return <Box key={i} sx={{ borderLeft: `3px solid ${c.primary}`, pl: 2, my: 1, color: c.onSurfaceVariant }}><Typography variant="body1">{render(b.inline)}</Typography></Box>;
        if (b.kind === 'li') return <Typography key={i} variant="body1" sx={{ pl: 2.5, textIndent: -14, my: 0.25 }}>• {render(b.inline)}</Typography>;
        return <Typography key={i} variant="body1" sx={{ my: 1, lineHeight: 1.7 }}>{render(b.inline)}</Typography>;
      })}
    </Box>
  );
}
