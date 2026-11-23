import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Badge, Box, ButtonBase, Divider, IconButton, Menu, MenuItem, Tooltip, Typography } from '@mui/material';
import Home from '@mui/icons-material/HomeOutlined';
import HomeFilled from '@mui/icons-material/Home';
import Add from '@mui/icons-material/Add';
import Storefront from '@mui/icons-material/PublicOutlined';           // Explorar: globo
import StorefrontFilled from '@mui/icons-material/Public';
import Build from '@mui/icons-material/DesignServicesOutlined';         // Criar: régua e lápis
import BuildFilled from '@mui/icons-material/DesignServices';
import CloudOff from '@mui/icons-material/CloudOffOutlined';
import Tag from '@mui/icons-material/Tag';
import MapIcon from '@mui/icons-material/MapOutlined';
import VolumeUp from '@mui/icons-material/VolumeUpOutlined';
import MenuBook from '@mui/icons-material/MenuBookOutlined';
import Person from '@mui/icons-material/PersonOutline';
import Pets from '@mui/icons-material/PetsOutlined';
import StickyNote from '@mui/icons-material/StickyNote2Outlined';
import Settings from '@mui/icons-material/SettingsOutlined';
import Forum from '@mui/icons-material/ForumOutlined';
import EventIcon from '@mui/icons-material/EventOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import People from '@mui/icons-material/PeopleOutline';
import PeopleFilled from '@mui/icons-material/People';
import PersonAdd from '@mui/icons-material/PersonAddAltOutlined';
import Dashboard from '@mui/icons-material/DashboardOutlined';
import Description from '@mui/icons-material/DescriptionOutlined';
import PushPin from '@mui/icons-material/PushPinOutlined';
import AccountCircle from '@mui/icons-material/AccountCircleOutlined';
import VisibilityOff from '@mui/icons-material/VisibilityOffOutlined';
import Lock from '@mui/icons-material/LockOutlined';
import { ChannelKind, can, conversationTitle, friendsOf, groupedChannels, isMember, useApp } from '@td/core';
import { initials as initialsOf } from '@td/theme';
import { useM3 } from '../theme';
import { desktop, dragRegion } from './WindowControls';
import { Cover, UserAvatar } from '../components/ui';
import { Ctx, useRouteContext } from './routeContext';

export const RAIL_W = 80, PANE_W = 288;

export const CHANNEL_ICON: Record<ChannelKind, React.ReactElement> = {
  session: <MapIcon />, voice: <VolumeUp />, chat: <Tag />, wiki: <MenuBook />, notes: <StickyNote />, calendar: <EventIcon />, characters: <Person />, npcs: <Pets />,
};

/* ---------- Navigation Rail (M3) ---------- */
function RailItem({ to, label, active, badge, dot, icon, onClick, hint }: { to: string; label: string; active: boolean; badge?: number; /** ponto discreto em vez de número vermelho (algo pendente, não um alerta) */ dot?: boolean; icon: React.ReactNode; onClick?: (e: React.MouseEvent<HTMLElement>) => void; hint?: string }) {
  const { c } = useM3();
  return (
    <ButtonBase component={to ? Link : 'button'} {...(to ? { to } : {})} onClick={onClick} aria-label={hint ? `${label} · ${hint}` : label} title={hint} aria-current={active ? 'page' : undefined}
      sx={{ flexDirection: 'column', gap: 0.5, width: RAIL_W, py: 0.5, '&:hover .ind': { bgcolor: active ? c.secondaryContainer : c.surfaceContainerHighest } }}>
      <Box className="ind" sx={{ width: 56, height: 32, borderRadius: 4, display: 'grid', placeItems: 'center', bgcolor: active ? c.secondaryContainer : 'transparent', color: active ? c.onSecondaryContainer : c.onSurfaceVariant, transition: 'background-color .2s' }}>
        {dot ? <Badge variant="dot" invisible={!badge} overlap="circular" sx={{ '& .MuiBadge-dot': { bgcolor: c.tertiary } }}>{icon}</Badge> : <Badge badgeContent={badge} color="error">{icon}</Badge>}
      </Box>
      <Typography noWrap sx={{ fontSize: 12, lineHeight: '16px', fontWeight: 500, maxWidth: 72, color: active ? c.onSurface : c.onSurfaceVariant }}>{label}</Typography>
    </ButtonBase>
  );
}

export function SpaceRail({ onNavigate }: { onNavigate?: () => void }) {
  const { c, accent } = useM3();
  const ctx = useRouteContext();
  const tables = useApp((s) => s.tables), meId = useApp((s) => s.meId), me = useApp((s) => s.users.find((u) => u.id === s.meId)), pending = useApp((s) => s.outbox.length), fr = useApp((s) => s.friendships);
  const mine = tables.filter((t) => isMember(t, meId));
  const pinned = mine.filter((t) => me?.pinnedTables?.includes(t.id) || (ctx.kind === 'table' && ctx.tableId === t.id));   // a mesa aberta aparece mesmo sem estar fixada
  const invites = tables.filter((t) => t.invites.some((i) => i.userId === meId && i.status === 'pending')).length;
  const requests = friendsOf(fr, meId).incoming.length;
  return (
    <Box component="nav" aria-label="destinos" onClick={onNavigate} sx={{ ...dragRegion(), width: RAIL_W, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, py: 1.5, bgcolor: desktop() ? c.surfaceContainerHigh : c.surface, overflowY: 'auto', overflowX: 'hidden', height: '100%' }}>
      <RailItem to="/" label="Início" active={ctx.kind === 'home'} badge={invites} icon={ctx.kind === 'home' ? <HomeFilled /> : <Home />} />
      <RailItem to="/social" label="Social" active={ctx.kind === 'social'} badge={requests} icon={ctx.kind === 'social' ? <PeopleFilled /> : <People />} />
      <RailItem to="/marketplace" label="Explorar" active={ctx.kind === 'market'} icon={ctx.kind === 'market' ? <StorefrontFilled /> : <Storefront />} />
      <RailItem to="/characters" label="Criar" active={ctx.kind === 'create'} icon={ctx.kind === 'create' ? <BuildFilled /> : <Build />} />
      {pinned.length > 0 && <Divider flexItem sx={{ mx: 2, my: 0.5 }} aria-label="mesas fixadas" />}
      {pinned.map((t) => {
        const a = accent(t.id, t.color);
        return <RailItem key={t.id} to={`/tables/${t.id}`} label={t.name} active={ctx.kind === 'table' && ctx.tableId === t.id}
          icon={<Avatar sx={{ width: 28, height: 28, fontSize: 12, fontWeight: 600, bgcolor: a.container, color: a.onContainer }}>{initialsOf(t.name)}</Avatar>} />;
      })}
      <Box sx={{ flex: 1 }} />
      <RailItem to="/settings" label="Conta" active={ctx.kind === 'account'} badge={pending} dot hint={pending ? `${pending} ${pending === 1 ? 'alteração aguardando' : 'alterações aguardando'} sincronização` : undefined} icon={<Box sx={{ display: 'flex' }}><UserAvatar id={meId} size={28} /></Box>} />
    </Box>
  );
}

/* ---------- Navigation Drawer padrão (M3) ---------- */
export function NavItem({ to, icon, label, active, onClick, trailing }: { to: string; icon: React.ReactNode; label: string; active: boolean; onClick?: () => void; trailing?: React.ReactNode }) {
  const { c } = useM3();
  return (
    <ButtonBase component={Link} to={to} onClick={onClick} aria-current={active ? 'page' : undefined}
      sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.5, px: 2, height: 48, borderRadius: 7, textAlign: 'left', color: active ? c.onSecondaryContainer : c.onSurfaceVariant, bgcolor: active ? c.secondaryContainer : 'transparent', '&:hover': { bgcolor: active ? c.secondaryContainer : c.surfaceContainerHighest } }}>
      <Box sx={{ display: 'flex' }}>{icon}</Box>
      <Typography variant="subtitle2" noWrap sx={{ flex: 1, color: 'inherit', fontWeight: active ? 700 : 500 }}>{label}</Typography>{trailing}
    </ButtonBase>
  );
}
const Section = ({ title, children }: { title?: string; children: React.ReactNode }) => (
  <Box sx={{ py: 1 }}>{title && <Typography variant="subtitle2" sx={{ px: 2, py: 1, color: 'text.secondary' }}>{title}</Typography>}{children}</Box>
);
const DrawerHead = ({ children }: { children: React.ReactNode }) => <Box sx={{ px: 2, height: 64, display: 'flex', alignItems: 'center', gap: 1 }}>{children}</Box>;

function TableChannels({ tableId, ctx, close }: { tableId: string; ctx: Extract<Ctx, { kind: 'table' }>; close?: () => void }) {
  const { c } = useM3();
  const nav = useNavigate();
  const table = useApp((s) => s.tables.find((t) => t.id === tableId));
  const meId = useApp((s) => s.meId), leave = useApp((s) => s.removeMember), togglePin = useApp((s) => s.togglePinTable);
  const pinnedHere = useApp((s) => !!s.users.find((u) => u.id === s.meId)?.pinnedTables?.includes(tableId));
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const system = useApp((s) => s.systems.find((x) => x.id === table?.systemId));
  const allChars = useApp((s) => s.characters);
  const mine = useMemo(() => allChars.filter((x) => x.tableId === tableId && x.ownerId === meId && x.kind === 'pc'), [allChars, tableId, meId]);   // (seletor que cria array novo a cada leitura causaria laço infinito)
  const myNotes = useApp((s) => s.notes.filter((n) => n.tableId === tableId && n.ownerId === s.meId).length);
  if (!table) return null;
  const P = (p: Parameters<typeof can>[2]) => can(table, meId, p);
  const groups = groupedChannels(table, meId);
  const notesChannel = groups.flatMap((g) => g.channels).find((ch) => ch.kind === 'notes');
  const anyAdmin = P('table.manage') || P('members.invite') || P('members.manage') || P('channels.manage');
  return (
    <>
      <Box sx={{ position: 'relative', flexShrink: 0 }}>
        {table.banner && <Cover seed={table.id} banner={table.banner} accentColor={table.color} height={104} sx={{ position: 'absolute', inset: 0, borderRadius: '0 16px 0 0' }} />}
        <ButtonBase onClick={(e) => setMenu(e.currentTarget)} aria-label="menu da mesa" sx={{ position: 'relative', width: '100%', justifyContent: 'space-between', alignItems: table.banner ? 'flex-end' : 'center', px: 2, pb: table.banner ? 1.5 : 0, height: table.banner ? 104 : 64, textAlign: 'left', color: table.banner?.uri ? '#fff' : undefined, textShadow: table.banner?.uri ? '0 1px 4px rgba(0,0,0,.6)' : undefined }}>
          <Typography variant="h6" noWrap sx={{ fontWeight: 400 }}>{table.name}</Typography><ExpandMore />
        </ButtonBase>
      </Box>
      <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
        {table.systemId && <MenuItem onClick={() => { setMenu(null); nav(`/systems/${table.systemId}`); }}>Página do sistema e wiki</MenuItem>}
        {anyAdmin && <MenuItem onClick={() => { setMenu(null); nav(`/tables/${tableId}/settings`); }}>Configurações da mesa</MenuItem>}
        {P('members.invite') && <MenuItem onClick={() => { setMenu(null); nav(`/tables/${tableId}/settings/membros`); }}>Convidar pessoas</MenuItem>}
        <MenuItem onClick={() => { setMenu(null); togglePin(tableId); }}>{pinnedHere ? 'Desafixar da barra' : 'Fixar na barra'}</MenuItem>
        {table.gmId !== meId && <MenuItem sx={{ color: 'error.main' }} onClick={() => { setMenu(null); leave(tableId, meId); nav('/'); }}>Sair da mesa</MenuItem>}
      </Menu>
      <Box sx={{ px: 1.5, pb: 2, overflowY: 'auto', flex: 1 }}>
        {system && <Section><NavItem onClick={close} to={`/systems/${system.id}`} icon={<MenuBook />} label={`Sistema · ${system.name}`} active={false} /></Section>}
        {/* acesso rápido: meus personagens e minhas notas nesta mesa */}
        {(mine.length > 0 || (myNotes > 0 && !notesChannel)) && <Section title="Meus nesta mesa">
          {mine.map((ch) => <NavItem key={ch.id} onClick={close} to={`/characters/${ch.id}`} icon={<Person />} label={ch.name} active={false} />)}
          {/* com um canal de notas visível, a contagem vai nele (sem item repetido) */}
          {myNotes > 0 && !notesChannel && <NavItem onClick={close} to="/notes" icon={<StickyNote />} label={`Minhas notas (${myNotes})`} active={false} />}
        </Section>}
        {groups.map((g, i) => (
          <Box key={g.category.id}>
            {i > 0 && <Divider sx={{ mx: 1 }} />}
            <Section title={g.category.name}>
              {g.channels.map((ch) => (
                <NavItem key={ch.id} onClick={close} to={`/tables/${tableId}/${ch.id}`} icon={CHANNEL_ICON[ch.kind]} label={ch.name} active={ctx.channelId === ch.id}
                  trailing={<>{ch.kind === 'notes' && myNotes > 0 && <Typography variant="caption" sx={{ px: 0.75, borderRadius: 2, bgcolor: c.surfaceContainerHighest, color: c.onSurfaceVariant, fontWeight: 600 }} aria-label={`${myNotes} notas suas`}>{myNotes}</Typography>}{ch.hidden && <Tooltip title="Oculto para membros"><VisibilityOff sx={{ fontSize: 16, color: c.onSurfaceVariant }} /></Tooltip>}{(ch.access?.view?.length || ch.access?.write?.length) ? <Tooltip title="Acesso restrito por cargo"><Lock sx={{ fontSize: 16, color: c.onSurfaceVariant }} /></Tooltip> : null}</>} />
              ))}
              {g.channels.length === 0 && <Typography variant="caption" color="text.secondary" sx={{ px: 2 }}>Categoria vazia</Typography>}
            </Section>
          </Box>
        ))}
      </Box>
    </>
  );
}

function HomeChannels({ ctx, close }: { ctx: Extract<Ctx, { kind: 'home' }>; close?: () => void }) {
  return (
    <>
      <DrawerHead><Typography variant="h6" sx={{ fontWeight: 400 }}>Início</Typography></DrawerHead>
      <Box sx={{ px: 1.5 }}><Section>
        <NavItem onClick={close} to="/" icon={<Dashboard />} label="Painel" active={ctx.page === 'overview'} />
        <NavItem onClick={close} to="/calendar" icon={<EventIcon />} label="Calendário" active={ctx.page === 'calendar'} />
      </Section></Box>
    </>
  );
}

function SocialChannels({ ctx, close }: { ctx: Extract<Ctx, { kind: 'social' }>; close?: () => void }) {
  const { c } = useM3();
  const { search } = useLocation();
  const convs = useApp((s) => s.conversations), users = useApp((s) => s.users), messages = useApp((s) => s.messages), meId = useApp((s) => s.meId), fr = useApp((s) => s.friendships);
  const cur = new URLSearchParams(search).get('c');
  const requests = friendsOf(fr, meId).incoming.length;
  const mine = convs.filter((x) => x.kind !== 'table' && x.memberIds.includes(meId));
  const last = (id: string) => messages.filter((m) => m.conversationId === id).at(-1)?.at ?? 0;
  const sorted = [...mine].sort((a, b) => last(b.id) - last(a.id));
  return (
    <>
      <DrawerHead><Typography variant="h6" sx={{ fontWeight: 400 }}>Social</Typography></DrawerHead>
      <Box sx={{ px: 1.5, pb: 2, overflowY: 'auto', flex: 1 }}>
        <Section><NavItem onClick={close} to="/social/add" icon={<PersonAdd />} label="Adicionar amigo" active={ctx.page === 'add'} trailing={requests ? <Badge badgeContent={requests} color="error" sx={{ mr: 1 }} /> : undefined} /></Section>
        <Divider sx={{ mx: 1 }} />
        <Section title="Chats e grupos">
          {sorted.map((d) => {
            const other = d.kind === 'dm' ? d.memberIds.find((m) => m !== meId) : null;
            return <NavItem key={d.id} onClick={close} to={`/social?c=${d.id}`} icon={other ? <UserAvatar id={other} size={24} /> : <Forum />} label={conversationTitle(d, users, meId)} active={ctx.page === 'chats' && cur === d.id} />;
          })}
          {sorted.length === 0 && <Typography variant="caption" color="text.secondary" sx={{ px: 2 }}>Nenhuma conversa ainda</Typography>}
          <NavItem onClick={close} to="/social?new=1" icon={<Add sx={{ color: c.primary }} />} label="Nova conversa ou grupo" active={false} />
        </Section>
      </Box>
    </>
  );
}

function CreateChannels({ ctx, close }: { ctx: Extract<Ctx, { kind: 'create' }>; close?: () => void }) {
  return (
    <>
      <DrawerHead><Typography variant="h6" sx={{ fontWeight: 400 }}>Criar</Typography></DrawerHead>
      <Box sx={{ px: 1.5 }}><Section>
        <NavItem onClick={close} to="/characters" icon={<Person />} label="Personagens" active={ctx.page === 'characters'} />
        <NavItem onClick={close} to="/notes" icon={<StickyNote />} label="Notas" active={ctx.page === 'notes'} />
        <NavItem onClick={close} to="/sheets" icon={<Description />} label="Fichas" active={ctx.page === 'sheets'} />
        <NavItem onClick={close} to="/creator" icon={<Build />} label="Sistemas" active={ctx.page === 'systems'} />
        <NavItem onClick={close} to="/maps" icon={<MapIcon />} label="Mapas" active={ctx.page === 'maps'} />
      </Section></Box>
    </>
  );
}

export function ChannelPane({ onNavigate }: { onNavigate?: () => void }) {
  const { c } = useM3();
  const ctx = useRouteContext();
  const body = ctx.kind === 'table' ? <TableChannels tableId={ctx.tableId} ctx={ctx} close={onNavigate} />
    : ctx.kind === 'home' ? <HomeChannels ctx={ctx} close={onNavigate} />
    : ctx.kind === 'social' ? <SocialChannels ctx={ctx} close={onNavigate} />
    : ctx.kind === 'create' ? <CreateChannels ctx={ctx} close={onNavigate} /> : null;
  if (!body) return null;
  return <Box sx={{ ...dragRegion(), width: PANE_W, flexShrink: 0, display: 'flex', flexDirection: 'column', bgcolor: desktop() ? c.surfaceContainerHigh : c.surfaceContainerLow, borderRadius: desktop() ? 0 : '0 16px 16px 0', height: '100%' }}>{body}</Box>;
}
