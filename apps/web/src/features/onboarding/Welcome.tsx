import { useState } from 'react';
import { Alert, Box, Button, Checkbox, Divider, FormControlLabel, Link, Paper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import Google from '@mui/icons-material/Google';
import { acceptLegal, authErrorText, legalAccepted, login, register, remoteEnabled, useApp, usePrefs } from '@td/core';
import { useM3 } from '../../theme';
import { InstallApp } from '../../components/InstallApp';
import { WindowControls, desktop, dragRegion } from '../../layout/WindowControls';

/**
 * Primeira tela do app publicado. Com servidor configurado (VITE_TD_API), cria conta ou entra de verdade;
 * sem servidor, o formulário aparece desativado. "Entrar sem conta" cria um perfil só neste navegador.
 */
export function Welcome({ embedded, onClose }: { embedded?: boolean; onClose?: () => void } = {}) {
  const { c } = useM3();
  const online = remoteEnabled();
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [f, setF] = useState({ name: '', handle: '', email: '', password: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [agree, setAgree] = useState(() => legalAccepted(usePrefs.getState()));
  const enter = () => { acceptLegal(); useApp.getState().createUser('Jogador'); };
  const ok = mode === 'login' ? !!f.email.trim() && !!f.password : !!f.name.trim() && !!f.email.trim() && f.password.length >= 8;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!online || !ok || busy || (mode === 'register' && !agree)) return;
    setBusy(true); setErr(null);
    try {
      if (mode === 'login') { acceptLegal(); await login({ email: f.email.trim(), password: f.password }); }
      else { acceptLegal(); await register({ name: f.name.trim(), email: f.email.trim(), password: f.password, ...(f.handle.trim() ? { handle: f.handle.trim().replace(/^@/, '') } : {}) }); }
    } catch (x) { setErr(authErrorText(x)); } finally { setBusy(false); }
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Box sx={embedded ? {} : { minHeight: '100%', display: 'grid', placeItems: 'center', p: 2, bgcolor: 'background.default', overflow: 'auto' }}>
      {!embedded && desktop() && <Box sx={{ ...dragRegion(), position: 'fixed', top: 0, left: 0, right: 0, height: 36, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', zIndex: 1 }}><WindowControls /></Box>}
      <Paper elevation={0} sx={{ width: '100%', maxWidth: 440, p: { xs: 3, sm: 4 }, borderRadius: 7, bgcolor: c.surfaceContainerLow, ...(embedded ? { mx: 'auto' } : {}) }}>
        <Stack spacing={2.5}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box component="svg" viewBox="0 0 100 100" sx={{ width: 40, height: 40 }} aria-hidden="true">
              <polygon points="50,4 93,27 93,73 50,96 7,73 7,27" fill={c.primary} />
              <polygon points="50,18 80,66 20,66" fill="none" stroke={c.onPrimary} strokeWidth="6" strokeLinejoin="round" />
            </Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Tables and Dices</Typography>
          </Box>
          <Box>
            <Typography variant="h4" component="h1" sx={{ fontWeight: 500 }}>{mode === 'login' ? 'Entrar' : 'Criar sua conta'}</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>Para jogar com seus amigos em qualquer dispositivo.</Typography>
          </Box>
          <Alert severity="warning" sx={{ borderRadius: 3 }}><strong>Versão alfa:</strong> algumas funcionalidades ainda estão faltando ou não foram totalmente integradas. Podem ocorrer falhas e perda de dados; exporte o que for importante.</Alert>
          {!online && <Alert severity="info" sx={{ borderRadius: 3 }}>As contas online chegam em breve. Por enquanto, entre sem conta: tudo fica salvo neste navegador.</Alert>}
          {online && <ToggleButtonGroup exclusive fullWidth size="small" value={mode} onChange={(_, v) => { if (v) { setMode(v); setErr(null); } }}><ToggleButton value="register">Criar conta</ToggleButton><ToggleButton value="login">Já tenho conta</ToggleButton></ToggleButtonGroup>}
          <Stack spacing={1.5} component="form" onSubmit={submit} noValidate>
            <Box component="fieldset" disabled={!online || busy} sx={{ border: 0, p: 0, m: 0, display: 'grid', gap: 1.5 }} aria-label={online ? 'dados da conta' : 'cadastro (em breve)'}>
              {mode === 'register' && <TextField label="Nome" autoComplete="name" value={f.name} onChange={set('name')} disabled={!online || busy} fullWidth />}
              {mode === 'register' && online && <TextField label="Identificador (opcional)" placeholder="como os amigos te acham" value={f.handle} onChange={set('handle')} disabled={busy} slotProps={{ input: { startAdornment: <Typography color="text.secondary" sx={{ mr: 0.5 }}>@</Typography> } }} fullWidth />}
              <TextField label="E-mail" type="email" autoComplete="email" value={f.email} onChange={set('email')} disabled={!online || busy} fullWidth />
              <TextField label="Senha" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} disabled={!online || busy} helperText={online && mode === 'register' ? 'Pelo menos 8 caracteres' : undefined} fullWidth />
            </Box>
            {err && <Alert severity="error" sx={{ borderRadius: 3 }} role="alert">{err}</Alert>}
            {mode === 'register' && <FormControlLabel sx={{ alignItems: 'flex-start', mr: 0 }} control={<Checkbox checked={agree} onChange={(_, v) => setAgree(v)} disabled={!online || busy} sx={{ pt: 0.5 }} />} label={<Typography variant="body2">Tenho 13 anos ou mais e li e aceito os <Link href="/termos" target="_blank" rel="noopener">Termos de Uso</Link> e a <Link href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</Link>.</Typography>} />}
            <Button type="submit" variant="contained" size="large" disabled={!online || !ok || busy || (mode === 'register' && !agree)}>{busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}</Button>
            <Button variant="outlined" size="large" startIcon={<Google />} disabled>Continuar com Google (em breve)</Button>
            {!online && <Button size="large" disabled>Já tenho conta</Button>}
          </Stack>
          {!embedded && <Divider>ou</Divider>}
          {!embedded && <Button variant={online ? 'outlined' : 'contained'} size="large" onClick={enter} sx={{ height: 52, borderRadius: 7, ...(online ? {} : { bgcolor: c.primary, color: c.onPrimary }) }}>Entrar sem conta (modo local)</Button>}
          {!embedded && <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>Experimente sem cadastro: seus dados ficam guardados no seu próprio dispositivo. Ao continuar sem conta ou entrar, você concorda com os <Link href="/termos" target="_blank" rel="noopener">Termos</Link> e a <Link href="/privacidade" target="_blank" rel="noopener">Privacidade</Link>.</Typography>}
          {!embedded && <InstallApp compact />}
          {!embedded && <Button href="/" size="small" sx={{ alignSelf: 'center' }}>Voltar ao site</Button>}
          {embedded && <Button size="small" onClick={onClose} sx={{ alignSelf: 'center' }}>Agora não</Button>}
        </Stack>
      </Paper>
    </Box>
  );
}
