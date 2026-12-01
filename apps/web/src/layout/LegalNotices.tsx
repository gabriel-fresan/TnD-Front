import { useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Paper, Typography } from '@mui/material';
import { acceptLegal, legalAccepted, logout, signedInRemote, useApp, usePrefs } from '@td/core';
import { useM3 } from '../theme';

const KEY = 'td-cookie-ok';   // a mesma chave do site (mesma origem): quem aceitou lá não vê de novo aqui
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return '1'; } };

/** Aviso de cookies: só armazenamento essencial (sem rastreamento); serve para informar, não para pedir consentimento. */
export function CookieNotice() {
  const { c } = useM3();
  const [open, setOpen] = useState(() => !read(KEY));
  if (!open) return null;
  return (
    <Paper role="region" aria-label="Aviso de cookies" elevation={6} sx={{ position: 'fixed', left: 12, right: 12, bottom: 12, zIndex: 1500, maxWidth: 640, mx: 'auto', p: 2, borderRadius: 4, bgcolor: c.surfaceContainerHigh, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
      <Typography variant="body2" sx={{ flex: 1, minWidth: 220 }}>Usamos apenas armazenamento <strong>essencial</strong> (sessão, preferências e modo offline). Sem rastreamento nem publicidade. <Link href="/cookies" target="_blank" rel="noopener">Saiba mais</Link></Typography>
      <Button variant="contained" onClick={() => { try { localStorage.setItem(KEY, '1'); } catch { /* sem armazenamento */ } setOpen(false); }}>Entendi</Button>
    </Paper>
  );
}

/** Faixa fina de versão alfa no alto do app (volta a cada sessão; dá para fechar). */
export function BetaBar() {
  const [open, setOpen] = useState(() => { try { return !sessionStorage.getItem('td-beta-bar'); } catch { return true; } });
  if (!open) return null;
  return (
    <Alert severity="warning" variant="filled" sx={{ borderRadius: 0, py: 0, alignItems: 'center', '& .MuiAlert-message': { py: 0.5 } }}
      onClose={() => { try { sessionStorage.setItem('td-beta-bar', '1'); } catch { /* ignora */ } setOpen(false); }}>
      <strong>Versão alfa:</strong> algumas funcionalidades ainda estão faltando ou não foram totalmente integradas. <Link href="/termos" target="_blank" rel="noopener" color="inherit" underline="always">Termos</Link>
    </Alert>
  );
}

/** Quem já tem perfil mas ainda não aceitou a versão atual dos Termos e da Privacidade (contas antigas ou texto novo) precisa aceitar para continuar. */
export function LegalGate() {
  const legal = usePrefs((s) => s.legal), ok = legalAccepted({ legal });
  if (ok) return null;
  const leave = () => { if (signedInRemote()) void logout(() => useApp.getState().resetDemo()); else useApp.getState().resetDemo(); };
  return (
    <Dialog open aria-labelledby="legal-title" maxWidth="xs" fullWidth>
      <DialogTitle id="legal-title">Termos de Uso e Privacidade</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 1.5 }}>Para continuar, leia e aceite os documentos abaixo{legal ? ' (atualizamos o texto)' : ''}.</Typography>
        <Box component="ul" sx={{ m: 0, pl: 3 }}>
          <li><Link href="/termos" target="_blank" rel="noopener">Termos de Uso</Link></li>
          <li><Link href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</Link></li>
          <li><Link href="/cookies" target="_blank" rel="noopener">Cookies e armazenamento local</Link></li>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>O T&D está em versão alfa: algumas funcionalidades ainda não estão completas. Você declara ter 13 anos ou mais.</Typography>
      </DialogContent>
      <DialogActions><Button color="inherit" onClick={leave}>Sair</Button><Button variant="contained" onClick={acceptLegal}>Li e aceito</Button></DialogActions>
    </Dialog>
  );
}
