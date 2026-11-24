import { useEffect, useState } from 'react';
import { Outlet, useSearchParams } from 'react-router-dom';
import { Box, Fab, IconButton, SwipeableDrawer, Tooltip, Typography, useMediaQuery } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import MenuOpen from '@mui/icons-material/MenuOpen';
import Groups from '@mui/icons-material/GroupsOutlined';
import Add from '@mui/icons-material/Add';
import { conversationTitle, findChannel, useApp, usePrefs, useSession, useVoiceStore, bindMusic, bindSounds } from '@td/core';
import { useM3 } from '../theme';
import { useFabStore } from '../fab';
import { GlobalSearch } from './GlobalSearch';
import { ChannelPane, SpaceRail } from './Sidebar';
import { MemberPane } from './MemberPane';
import { ReminderHost } from './ReminderHost';
import { playSound } from '../components/sound';
import { DiceToast } from './DiceToast';
import { NotifyHost } from './NotifyHost';
import { BetaBar } from './LegalNotices';
import { IncomingCall, OutgoingCall } from './IncomingCall';
import { SyncNotice } from './SyncNotice';
import { CallBar } from './CallBar';
import { BottomNav, useShowBottomNav } from './BottomNav';
import { WindowControls, desktop, dragRegion } from './WindowControls';
import { AskHost } from '../components/AskDialog';
import { CallHost, startConversationCall } from '../features/voice/callMedia';
import { disableLivekit, enableLivekit, useLivekitSync } from '../features/voice/livekit';
import { useMusic } from '../features/voice/music';
import CallIcon from '@mui/icons-material/CallOutlined';
import { hasPane, useRouteContext } from './routeContext';
import { useImmersive } from '../immersive';

const HOME_TITLES = { overview: 'Painel', calendar: 'Calendário' } as const;
const CREATE_TITLES = { characters: 'Personagens', notes: 'Notas', sheets: 'Fichas', systems: 'Sistemas', maps: 'Mapas' } as const;
const SETTINGS_TITLES = { geral: 'Geral', canais: 'Canais e categorias', membros: 'Membros', cargos: 'Cargos e permissões', biblioteca: 'Emojis e sons' } as const;

export function AppShell() {
  const { c } = useM3();
  const ctx = useRouteContext();
  const online = useSession((s) => !!s.refreshToken);
  useEffect(() => { if (online) enableLivekit(); return () => disableLivekit(); }, [online]);   // com conta, a chamada passa pelo servidor
  useLivekitSync();
  useEffect(() => bindSounds((uri, v) => playSound(uri, v)), []);   // sons rápidos tocados pelos outros
  useEffect(() => bindMusic(useMusic as never), []);   // música da chamada sincronizada com a sala
  useEffect(() => useVoiceStore.subscribe((st, old) => {   // ao sair da chamada de uma mesa, a música dela para (e os sons rápidos em andamento)
    if (!old.joinedKey || st.joinedKey) return;
    const m = useMusic.getState(), left = old.joinedKey.split('/')[0];
    if (m.tableId === left || m.playing) m.stop();
  }), []);
  const wide = useMediaQuery('(min-width:900px)');
  const fits = useMediaQuery('(min-width:1240px)');
  const compact = useMediaQuery('(max-width:599.95px)');
  const bottomNav = useShowBottomNav() && compact;
  const { sidebarCollapsed: collapsed, set } = usePrefs();
  const immersive = useImmersive((s) => s.on);          // modo imersivo (mapa): sem barra lateral nem superior
  const [side, setSide] = useState(false);
  const [members, setMembers] = useState(true);
  const [membersDrawer, setMembersDrawer] = useState(false);
  const fab = useFabStore((s) => s.fab);
  const pane = hasPane(ctx);
  const [sp, setSp] = useSearchParams();
  const conv = useApp((s) => (ctx.kind === 'social' && ctx.page === 'chats' ? s.conversations.find((x) => x.id === sp.get('c')) : undefined));
  const users = useApp((s) => s.users), meId = useApp((s) => s.meId);
  const inConvCall = useVoiceStore((s) => !!conv && s.joinedKey === `conv/${conv.id}`);
  const table = useApp((s) => (ctx.kind === 'table' ? s.tables.find((t) => t.id === ctx.tableId) : undefined));
  const channel = ctx.kind === 'table' ? findChannel(table, ctx.channelId) : undefined;
  const title = ctx.kind === 'table' ? (ctx.settings ? `Configurações · ${SETTINGS_TITLES[ctx.settings]}` : channel?.name ?? table?.name ?? '') : ctx.kind === 'home' ? HOME_TITLES[ctx.page] : ctx.kind === 'social' ? (conv ? conversationTitle(conv, users, meId) : ctx.page === 'add' ? 'Adicionar amigo' : 'Conversas') : ctx.kind === 'market' ? 'Explorar' : ctx.kind === 'create' ? CREATE_TITLES[ctx.page] : 'Conta e configurações';
  const bleed = ctx.kind === 'table' && !ctx.settings && channel?.kind === 'session';   // o mapa ocupa o corpo todo, sem moldura própria
  const memberChannel = ctx.kind === 'table' && channel?.kind === 'chat';          // painel de membros só nos chats
  const inlineMembers = !!table && memberChannel && fits && members && !immersive;

  return (
    <Box sx={{ display: 'flex', height: '100%', bgcolor: desktop() ? c.surfaceContainerHigh : 'background.default' }}>
      <CallHost />
      {immersive ? null : wide ? <><SpaceRail />{pane && !collapsed && <ChannelPane />}</> : (
        <SwipeableDrawer open={side} onOpen={() => setSide(true)} onClose={() => setSide(false)} disableSwipeToOpen
          ModalProps={{ keepMounted: false }} slotProps={{ paper: { sx: { bgcolor: c.surface } } }}>
          <Box sx={{ display: 'flex', height: '100%' }}><SpaceRail /><ChannelPane onNavigate={() => setSide(false)} /></Box>
        </SwipeableDrawer>
      )}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', position: 'relative' }}>
        <BetaBar />
        {/* imersivo no desktop: só uma faixa fina e transparente para arrastar a janela e ter os botões dela */}
        {immersive && desktop() && <Box sx={{ ...dragRegion(), height: 32, flexShrink: 0, display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}><WindowControls /></Box>}
        {!immersive && <Box component="header" sx={{ ...dragRegion(), display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', sm: 'minmax(0, 1fr) minmax(200px, 480px) auto' }, alignItems: 'center', gap: 1, px: { xs: 2, md: 3 }, height: 64, flexShrink: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          {(pane || !wide) && <Tooltip title={wide ? (collapsed ? 'Mostrar barra lateral' : 'Recolher barra lateral') : 'Menu'}>
            <IconButton edge="start" aria-label={wide ? (collapsed ? 'mostrar barra lateral' : 'recolher barra lateral') : 'menu'} aria-pressed={wide ? !collapsed : undefined} onClick={() => (wide ? set({ sidebarCollapsed: !collapsed }) : setSide(true))}>{wide && !collapsed ? <MenuOpen /> : <MenuIcon />}</IconButton>
          </Tooltip>}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {table && <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ lineHeight: 1 }}>{table.name}{channel?.description ? ` · ${channel.description}` : ''}</Typography>}
            {conv && <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ lineHeight: 1 }}>{{ dm: 'Mensagem direta', group: 'Grupo', table: 'Chat da mesa' }[conv.kind]}</Typography>}
            <Typography variant="h6" noWrap sx={{ fontWeight: 400 }}>{title}</Typography>
          </Box>
                    </Box>
          <Box sx={{ width: '100%', display: { xs: 'none', sm: 'block' } }}><GlobalSearch /></Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 0.5, gridColumn: { xs: 2, sm: 3 } }}>{conv && conv.kind !== 'table' && <Tooltip title={inConvCall ? 'Voltar à chamada' : conv.kind === 'dm' ? 'Ligar' : 'Ligar para o grupo'}><IconButton aria-label={inConvCall ? 'voltar à chamada' : 'ligar'} onClick={async () => { if (!inConvCall) await startConversationCall(conv.id); const n = new URLSearchParams(sp); n.set('call', '1'); setSp(n, { replace: true }); }} sx={inConvCall ? { bgcolor: c.primaryContainer, color: c.onPrimaryContainer } : undefined}><CallIcon /></IconButton></Tooltip>}
            <CallBar />
            {table && memberChannel && (
            <Tooltip title="Membros"><IconButton aria-label="membros" aria-pressed={fits ? members : membersDrawer} onClick={() => (fits ? setMembers((m) => !m) : setMembersDrawer(true))} sx={{ color: (fits && members) ? c.primary : undefined }}><Groups /></IconButton></Tooltip>
          )}<WindowControls /></Box>
        </Box>}
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', ...(desktop() && !immersive ? { bgcolor: 'background.default', borderRadius: 4, m: '0 8px 8px 0', overflow: 'hidden' } : {}) }}>
          <Box sx={{ flex: 1, minWidth: 0, position: 'relative' }}>
            <Box component="main" sx={{ position: 'absolute', inset: 0, overflow: 'auto', ...(bleed ? { p: 0 } : { px: { xs: 2, md: 3 }, pt: 2, pb: fab ? 12 : 3 }) }}><Outlet /></Box>
            {fab && <Fab variant="extended" onClick={fab.onClick} aria-label={fab.label} sx={{ position: 'absolute', right: 24, bottom: 24, height: 56, px: 3, gap: 1, bgcolor: c.primaryContainer, color: c.onPrimaryContainer, '&:hover': { bgcolor: c.primaryContainer, filter: 'brightness(.97)' } }}><Add />{fab.label}</Fab>}
          </Box>
          {inlineMembers && <MemberPane table={table} />}
        </Box>
        {bottomNav && !immersive && <BottomNav />}
      </Box>
      {table && !fits && <SwipeableDrawer anchor="right" open={membersDrawer} onOpen={() => setMembersDrawer(true)} onClose={() => setMembersDrawer(false)} disableSwipeToOpen
        ModalProps={{ keepMounted: false }}>
        <MemberPane table={table} />
      </SwipeableDrawer>}
      <ReminderHost /><DiceToast /><IncomingCall /><OutgoingCall /><NotifyHost /><AskHost /><SyncNotice />
    </Box>
  );
}
