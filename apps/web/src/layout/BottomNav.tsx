import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Badge, Box, ButtonBase, Typography } from '@mui/material';
import Home from '@mui/icons-material/HomeOutlined';
import HomeFilled from '@mui/icons-material/Home';
import People from '@mui/icons-material/PeopleOutline';
import PeopleFilled from '@mui/icons-material/People';
import Public from '@mui/icons-material/PublicOutlined';
import PublicFilled from '@mui/icons-material/Public';
import Build from '@mui/icons-material/DesignServicesOutlined';
import BuildFilled from '@mui/icons-material/DesignServices';
import { friendsOf, useApp } from '@td/core';
import { useM3 } from '../theme';
import { UserAvatar } from '../components/ui';
import { Ctx, useRouteContext } from './routeContext';

/** Páginas de detalhe (editor, ficha, sistema) ou uma conversa aberta: como no app, a barra de baixo some. */
const DETAIL = /^\/(characters|sheets|maps|creator|systems)\/[^/]+/;
export function useShowBottomNav() {
  const ctx = useRouteContext(); const { pathname } = useLocation(); const [sp] = useSearchParams();
  return ctx.kind !== 'table' && !DETAIL.test(pathname) && !(ctx.kind === 'social' && sp.get('c'));
}

/** Barra de navegação M3 para telas estreitas (celular no navegador): os mesmos destinos do trilho lateral. */
export function BottomNav() {
  const { c } = useM3(); const ctx = useRouteContext();
  const tables = useApp((s) => s.tables), meId = useApp((s) => s.meId), fr = useApp((s) => s.friendships);
  const invites = tables.filter((t) => t.invites.some((i) => i.userId === meId && i.status === 'pending')).length;
  const requests = friendsOf(fr, meId).incoming.length;
  const items: { to: string; label: string; kind: Ctx['kind']; icon: React.ReactNode; on: React.ReactNode; badge?: number }[] = [
    { to: '/', label: 'Início', kind: 'home', icon: <Home />, on: <HomeFilled />, badge: invites },
    { to: '/social', label: 'Social', kind: 'social', icon: <People />, on: <PeopleFilled />, badge: requests },
    { to: '/marketplace', label: 'Explorar', kind: 'market', icon: <Public />, on: <PublicFilled /> },
    { to: '/characters', label: 'Criar', kind: 'create', icon: <Build />, on: <BuildFilled /> },
    { to: '/settings', label: 'Conta', kind: 'account', icon: <UserAvatar id={meId} size={24} />, on: <UserAvatar id={meId} size={24} /> },
  ];
  return (
    <Box component="nav" aria-label="navegação principal" sx={{ display: 'flex', flexShrink: 0, height: 72, pb: 'env(safe-area-inset-bottom)', bgcolor: c.surfaceContainer, borderTop: `1px solid ${c.outlineVariant}` }}>
      {items.map((i) => {
        const active = ctx.kind === i.kind;
        return (
          <ButtonBase key={i.to} component={Link} to={i.to} aria-current={active ? 'page' : undefined} aria-label={i.badge ? `${i.label} · ${i.badge} pendente${i.badge > 1 ? 's' : ''}` : i.label}
            sx={{ flex: 1, minWidth: 0, flexDirection: 'column', gap: 0.5, color: active ? c.onSurface : c.onSurfaceVariant }}>
            <Box sx={{ width: 56, height: 32, borderRadius: 4, display: 'grid', placeItems: 'center', bgcolor: active ? c.secondaryContainer : 'transparent', color: active ? c.onSecondaryContainer : 'inherit', transition: 'background-color .2s' }}>
              <Badge badgeContent={i.badge} color="error">{active ? i.on : i.icon}</Badge>
            </Box>
            <Typography noWrap sx={{ fontSize: 12, lineHeight: '16px', fontWeight: active ? 700 : 500 }}>{i.label}</Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
