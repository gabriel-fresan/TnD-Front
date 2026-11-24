import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { CssBaseline, GlobalStyles, ThemeProvider, useMediaQuery } from '@mui/material';
import { configureRemote, hydrateApp, resumeRemote, useApp, usePrefs } from '@td/core';
import './blobs';
import { buildTheme } from './theme';
import { App } from './App';
import { Welcome } from './features/onboarding/Welcome';
import { CookieNotice, LegalGate } from './layout/LegalNotices';
import { initPwa } from './pwa';
import { useRouteContext } from './layout/routeContext';

/** Aplica tema claro/escuro (preferência), densidade e a cor da mesa em que o usuário está. */
function Themed() {
  const ctx = useRouteContext();
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const { theme: pref, density } = usePrefs();
  const seed = useApp((s) => (ctx.kind === 'table' ? s.tables.find((t) => t.id === ctx.tableId)?.color : undefined));
  const dark = pref === 'system' ? systemDark : pref === 'dark';
  const signedIn = useApp((s) => s.users.some((u) => u.id === s.meId));   // modo limpo: sem perfil ainda → tela de cadastro
  const theme = React.useMemo(() => buildTheme(dark ? 'dark' : 'light', seed, density), [dark, seed, density]);
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {/* barras de rolagem finas, no tom do tema */}
      <GlobalStyles styles={(t) => ({
        '*': { scrollbarWidth: 'thin', scrollbarColor: `${t.m3.outlineVariant} transparent` },
        // No app desktop uma região de arrastar a janela engole os cliques de qualquer coisa sobreposta (pop-overs, menus, diálogos).
        // Enquanto houver um modal aberto, ninguém arrasta a janela: assim o que está por cima da barra lateral continua clicável.
        'body:has(.MuiModal-root:not(.MuiModal-hidden)) *': { WebkitAppRegion: 'no-drag !important' },
        '*::-webkit-scrollbar': { width: 12, height: 12 },
        '*::-webkit-scrollbar-track': { background: 'transparent' },
        '*::-webkit-scrollbar-corner': { background: 'transparent' },
        '*::-webkit-scrollbar-thumb': { background: t.m3.outlineVariant, borderRadius: 8, border: '3px solid transparent', backgroundClip: 'content-box' },
        '*::-webkit-scrollbar-thumb:hover': { background: t.m3.outline, backgroundClip: 'content-box', border: '3px solid transparent' },
      })} />
      {signedIn ? <><App /><LegalGate /></> : <Welcome />}
      <CookieNotice />
    </ThemeProvider>
  );
}
// Link direto (/app/tables/…) recuperado pelo 404.html do site: volta ao caminho original antes de iniciar o roteador.
try { const q = new URLSearchParams(location.search).get('__p'); if (q && q.startsWith('/')) history.replaceState(null, '', import.meta.env.BASE_URL.replace(/\/$/, '') + q); } catch { /* sem history */ }
initPwa();
// Offline-first: carrega os dados locais antes de renderizar.
// Servidor (opcional): VITE_TD_API=https://api.exemplo.com. Sem ele, tudo fica local.
configureRemote(import.meta.env.VITE_TD_API);
hydrateApp({ clean: import.meta.env.VITE_TD_CLEAN === '1' }).then(() => { void resumeRemote().catch(() => undefined); }).finally(() => createRoot(document.getElementById('root')!).render(<BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}><Themed /></BrowserRouter>));
