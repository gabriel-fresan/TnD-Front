import { ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Checkbox, Divider, IconButton, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Tooltip, Typography } from '@mui/material';
import GridView from '@mui/icons-material/GridViewOutlined';
import ViewList from '@mui/icons-material/ViewListOutlined';
import ArrowDropDown from '@mui/icons-material/ArrowDropDown';
import Check from '@mui/icons-material/Check';
import ArrowUp from '@mui/icons-material/ArrowUpward';
import ArrowDown from '@mui/icons-material/ArrowDownward';
import { useM3 } from '../theme';

/** Coluna de uma coleção: aparece no modo lista (se marcada) e pode servir de ordenação. */
export interface Col<T> { id: string; label: string; value: (x: T) => ReactNode; sort?: (a: T, b: T) => number; on?: boolean; width?: string }
interface Saved { mode: 'grid' | 'list'; sort: string; dir: 1 | -1; cols: string[] }
const load = (k: string): Partial<Saved> => { try { return JSON.parse(localStorage.getItem(`td-view:${k}`) ?? '{}'); } catch { return {}; } };
const save = (k: string, v: Saved) => { try { localStorage.setItem(`td-view:${k}`, JSON.stringify(v)); } catch { /* sem armazenamento */ } };

/**
 * Alterna entre grade e lista (como o botão do GNOME), com uma seta ao lado para escolher a ordenação
 * e quais colunas aparecem no modo denso. A escolha fica salva por tela.
 */
export function useCollection<T>(key: string, items: T[], cols: Col<T>[], defaultSort?: string) {
  const [st, setSt] = useState<Saved>(() => { const s = load(key); return { mode: s.mode ?? 'grid', sort: s.sort ?? defaultSort ?? cols.find((c) => c.sort)?.id ?? '', dir: s.dir ?? 1, cols: s.cols ?? cols.filter((c) => c.on).map((c) => c.id) }; });
  const patch = (p: Partial<Saved>) => setSt((o) => { const n = { ...o, ...p }; save(key, n); return n; });
  const sc = cols.find((c) => c.id === st.sort)?.sort;
  const sorted = sc ? [...items].sort((a, b) => sc(a, b) * st.dir) : items;
  const visible = cols.filter((c) => c.id !== 'name' && st.cols.includes(c.id));
  return { mode: st.mode, items: sorted, cols: visible, state: st, patch, allCols: cols };
}

export function ViewToggle<T>({ view }: { view: ReturnType<typeof useCollection<T>> }) {
  const { c } = useM3();
  const [el, setEl] = useState<HTMLElement | null>(null);
  const { state, patch, allCols } = view; const list = state.mode === 'list';
  const sortable = allCols.filter((x) => x.sort);
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', borderRadius: 3, bgcolor: c.surfaceContainerHigh, height: 40 }}>
      <Tooltip title={list ? 'Mostrar em grade' : 'Mostrar em lista'}><IconButton aria-label={list ? 'ver em grade' : 'ver em lista'} onClick={() => patch({ mode: list ? 'grid' : 'list' })}>{list ? <ViewList /> : <GridView />}</IconButton></Tooltip>
      <Tooltip title="Ordenar e escolher o que exibir"><IconButton size="small" aria-label="ordenação e colunas" onClick={(e) => setEl(e.currentTarget)} sx={{ ml: -0.5 }}><ArrowDropDown /></IconButton></Tooltip>
      <Menu anchorEl={el} open={!!el} onClose={() => setEl(null)} slotProps={{ paper: { sx: { minWidth: 240 } } }}>
        <ListSubheader sx={{ bgcolor: 'transparent', lineHeight: '32px' }}>Ordenar por</ListSubheader>
        {sortable.map((x) => (
          <MenuItem key={x.id} dense selected={state.sort === x.id} onClick={() => patch(state.sort === x.id ? { dir: (state.dir * -1) as 1 | -1 } : { sort: x.id, dir: 1 })}>
            <ListItemText>{x.label}</ListItemText>{state.sort === x.id && (state.dir === 1 ? <ArrowUp fontSize="small" /> : <ArrowDown fontSize="small" />)}
          </MenuItem>
        ))}
        <Divider />
        <ListSubheader sx={{ bgcolor: 'transparent', lineHeight: '32px' }}>Exibir na lista</ListSubheader>
        {allCols.filter((x) => x.id !== 'name').map((x) => { const on = state.cols.includes(x.id); return (
          <MenuItem key={x.id} dense onClick={() => patch({ cols: on ? state.cols.filter((y) => y !== x.id) : [...state.cols, x.id] })}>
            <ListItemIcon>{on ? <Check fontSize="small" /> : <Checkbox size="small" sx={{ visibility: 'hidden', p: 0 }} />}</ListItemIcon><ListItemText>{x.label}</ListItemText>
          </MenuItem>); })}
      </Menu>
    </Box>
  );
}

/** Modo lista denso: uma linha por item, primeira coluna é o nome. */
export function DenseList<T>({ items, cols, id, to, primary, lead, trailing, onOpen }: { onOpen?: (x: T) => void; items: T[]; cols: Col<T>[]; id: (x: T) => string; to?: (x: T) => string; primary: (x: T) => ReactNode; lead?: (x: T) => ReactNode; trailing?: (x: T) => ReactNode }) {
  const { c } = useM3();
  const tpl = `minmax(180px, 2fr) ${cols.map((x) => x.width ?? 'minmax(90px, 1fr)').join(' ')}${trailing ? ' auto' : ''}`;
  return (
    <Box role="table" sx={{ borderRadius: 3, bgcolor: c.surfaceContainerLow, overflowX: 'auto' }}>
      <Box role="row" sx={{ display: 'grid', gridTemplateColumns: tpl, gap: 2, px: 2, py: 1, minWidth: 560, color: c.onSurfaceVariant }}>
        <Typography variant="caption" role="columnheader">Nome</Typography>{cols.map((x) => <Typography key={x.id} variant="caption" role="columnheader" noWrap>{x.label}</Typography>)}{trailing && <span />}
      </Box>
      <Divider />
      {items.map((it) => (
        <Box key={id(it)} role="row" component={to?.(it) ? Link : 'div'} {...(to?.(it) ? { to: to(it) } : {})} onClick={onOpen ? () => onOpen(it) : undefined} sx={{ display: 'grid', gridTemplateColumns: tpl, gap: 2, px: 2, py: 1, alignItems: 'center', minWidth: 560, color: 'inherit', textDecoration: 'none', minHeight: 48, cursor: onOpen || to ? 'pointer' : 'default', '&:hover': { bgcolor: c.surfaceContainer } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>{lead?.(it)}<Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>{primary(it)}</Typography></Box>
          {cols.map((x) => <Typography key={x.id} variant="body2" color="text.secondary" component="div" noWrap role="cell">{x.value(it)}</Typography>)}
          {trailing && <Box onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>{trailing(it)}</Box>}
        </Box>
      ))}
    </Box>
  );
}
