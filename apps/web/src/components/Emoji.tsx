import { useEffect, useMemo, useState } from 'react';
import { Box, Button, IconButton, InputBase, Popover, Tab, Tabs, Tooltip, Typography } from '@mui/material';
import EmojiEmotions from '@mui/icons-material/EmojiEmotionsOutlined';
import { EmojiGroup, ID, STANDARD_EMOJIS, UsableItem, loadEmojis, searchEmojis, resolveEmoji, splitEmoji, usableLibrary, useApp } from '@td/core';
import { useM3 } from '../theme';

export function useLibCtx() {
  const systems = useApp((s) => s.systems), tables = useApp((s) => s.tables), users = useApp((s) => s.users), characters = useApp((s) => s.characters);
  return useMemo(() => ({ systems, tables, users, characters }), [systems, tables, users, characters]);
}

export function EmojiGlyph({ u, size = '1.4em' }: { u: UsableItem; size?: string }) {
  const { item } = u;
  return item.glyph ? <span title={`:${item.code}:`} style={{ fontSize: size, lineHeight: 1 }}>{item.glyph}</span>
    : <img src={item.uri} alt={`:${item.code}:`} title={`:${item.code}:`} style={{ height: size, width: size, objectFit: 'contain', verticalAlign: '-0.3em' }} />;
}

/** Texto com :atalhos: trocados pelos emojis do autor (mesa, sistema e pessoais permitidos). */
export function EmojiText({ text, tableId, authorId }: { text: string; tableId: ID | null; authorId: ID }) {
  const ctx = useLibCtx();
  const toks = splitEmoji(text);
  const res = toks.map((t) => (t.t === 'emoji' ? resolveEmoji(ctx, tableId, authorId, t.code) : undefined));
  const jumbo = toks.length > 0 && toks.length <= 3 && toks.every((t, i) => (t.t === 'emoji' ? !!res[i] : !t.v.trim()));
  return <>{toks.map((t, i) => (t.t === 'text' ? <span key={i}>{t.v}</span> : res[i] ? <EmojiGlyph key={i} u={res[i]!} size={jumbo ? '2.4em' : '1.4em'} /> : <span key={i}>:{t.code}:</span>))}</>;
}

const SRC = { table: 'Mesa', system: 'Sistema', personal: 'Meus' } as const;

/** Botão com seletor: emojis padrão + biblioteca (mesa, sistema e pessoais que você pode usar). */
export function EmojiPicker({ tableId, onPick, disabled }: { tableId: ID | null; onPick: (text: string) => void; disabled?: boolean }) {
  const { c } = useM3();
  const meId = useApp((s) => s.meId); const ctx = useLibCtx();
  const [el, setEl] = useState<HTMLElement | null>(null); const [tab, setTab] = useState(0); const [q, setQ] = useState('');
  const lib = useMemo(() => usableLibrary(ctx, tableId, meId, 'emoji'), [ctx, tableId, meId]);
  const tabs = useMemo(() => ['Padrão', ...(['table', 'system', 'personal'] as const).filter((k) => lib.some((u) => u.source === k)).map((k) => SRC[k])], [lib]);
  const cur = tabs[Math.min(tab, tabs.length - 1)];
  const items = cur === 'Padrão' ? [] : lib.filter((u) => SRC[u.source] === cur && (!q || u.item.code.includes(q.toLowerCase()) || u.item.name.toLowerCase().includes(q.toLowerCase())));
  const pick = (t: string) => { onPick(t); setEl(null); };
  // todos os emojis Unicode, carregados quando o seletor abre
  const [groups, setGroups] = useState<EmojiGroup[] | null>(null); const [cat, setCat] = useState(0); const [qs, setQs] = useState('');
  useEffect(() => { if (el && !groups) void loadEmojis().then(setGroups).catch(() => undefined); }, [el, groups]);
  const found = useMemo(() => (groups && qs.trim() ? searchEmojis(groups, qs) : null), [groups, qs]);
  return (
    <>
      <Tooltip title="Emojis"><span><IconButton aria-label="emojis" disabled={disabled} onClick={(e) => setEl(e.currentTarget)}><EmojiEmotions /></IconButton></span></Tooltip>
      <Popover open={!!el} anchorEl={el} onClose={() => setEl(null)} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Box sx={{ width: 340 }}>
          <Tabs value={Math.min(tab, tabs.length - 1)} onChange={(_, v) => setTab(v)} variant="scrollable" sx={{ minHeight: 40 }}>{tabs.map((t) => <Tab key={t} label={t} sx={{ minHeight: 40 }} />)}</Tabs>
          {cur === 'Padrão' && <Box sx={{ px: 1.5, pt: 1 }}><InputBase fullWidth placeholder="Buscar emoji (ex.: coração, gato, fogo)" value={qs} onChange={(e) => setQs(e.target.value)} sx={{ px: 1.5, height: 34, borderRadius: 4, bgcolor: c.surfaceContainerHigh, fontSize: 14 }} inputProps={{ 'aria-label': 'buscar emoji' }} />
            {groups && !found && <Box sx={{ display: 'flex', gap: 0.25, mt: 0.75, overflowX: 'auto' }}>{groups.map((g, i) => <Tooltip key={g.key} title={g.name}><Button aria-label={g.name} aria-pressed={cat === i} onClick={() => setCat(i)} sx={{ minWidth: 0, p: 0.5, fontSize: 18, lineHeight: 1, filter: cat === i ? 'none' : 'grayscale(1) opacity(.6)', borderBottom: cat === i ? `2px solid ${c.primary}` : '2px solid transparent', borderRadius: 0 }}>{g.icon}</Button></Tooltip>)}</Box>}</Box>}
          {cur !== 'Padrão' && <Box sx={{ px: 1.5, pt: 1 }}><InputBase fullWidth placeholder="Buscar pelo atalho" value={q} onChange={(e) => setQ(e.target.value)} sx={{ px: 1.5, height: 34, borderRadius: 4, bgcolor: c.surfaceContainerHigh, fontSize: 14 }} inputProps={{ 'aria-label': 'buscar emoji' }} /></Box>}
          <Box sx={{ p: 1.5, maxHeight: 260, overflowY: 'auto' }}>
            {cur === 'Padrão' ? (() => {
              const list = found ?? groups?.[Math.min(cat, (groups?.length ?? 1) - 1)]?.items.map((x) => x);
              if (!groups) return STANDARD_EMOJIS.map((g) => <Box key={g.name} sx={{ mb: 1 }}><Typography variant="caption" color="text.secondary">{g.name}</Typography><Box sx={{ display: 'flex', flexWrap: 'wrap' }}>{g.items.map((e) => <Button key={e} aria-label={`inserir ${e}`} onClick={() => pick(e)} sx={{ minWidth: 0, p: 0.5, fontSize: 22, lineHeight: 1 }}>{e}</Button>)}</Box></Box>);
              return <Box><Typography variant="caption" color="text.secondary">{found ? `${found.length} resultado(s)` : groups[Math.min(cat, groups.length - 1)].name}</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>{list?.map((x) => <Tooltip key={x.e} title={x.label}><Button aria-label={`inserir ${x.label}`} onClick={() => pick(x.e)} sx={{ minWidth: 0, p: 0.5, fontSize: 22, lineHeight: 1 }}>{x.e}</Button></Tooltip>)}{found?.length === 0 && <Typography variant="body2" color="text.secondary">Nenhum emoji encontrado.</Typography>}</Box></Box>;
            })()             : (
              <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
                {items.map((u) => <Tooltip key={u.item.id} title={`:${u.item.code}: · ${u.item.name}`}><Button aria-label={`inserir :${u.item.code}:`} onClick={() => pick(`:${u.item.code}:`)} sx={{ minWidth: 0, p: 0.75 }}><EmojiGlyph u={u} size="28px" /></Button></Tooltip>)}
                {items.length === 0 && <Typography variant="body2" color="text.secondary">Nada por aqui.</Typography>}
              </Box>
            )}
          </Box>
        </Box>
      </Popover>
    </>
  );
}
