import { useEffect, useRef, useState } from 'react';
import { LibraryManager } from '../../components/LibraryManager';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Autocomplete, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel, Paper, Stack, Switch, Tab, Tabs, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { TABLE_COLORS } from '@td/theme';
import { isCleanMode, hasSyncAdapter, logout, remoteEnabled, REST_ONLY, useApp, usePrefs, useSession, changePassword, signedInRemote, importLocal, localLeftovers } from '@td/core';
import { InstallApp } from '../../components/InstallApp';
import { Welcome } from '../onboarding/Welcome';
import { PageHeader, UserAvatar } from '../../components/ui';
import { readImage } from '../../components/image';
import { useM3 } from '../../theme';

const SECTIONS = [['conta', 'Perfil'], ['biblioteca', 'Minha biblioteca'], ['preferencias', 'Preferências'], ['seguranca', 'Segurança e dados'], ['sync', 'Sincronização']] as const;
type Sec = (typeof SECTIONS)[number][0];
const NO_ITEMS: never[] = [];
const zones = () => { try { return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone'); } catch { return ['America/Sao_Paulo', 'UTC']; } };

/** Sair da conta (as mesas continuam no servidor; os dados locais da conta saem deste aparelho). */
function LogoutCard() {
  const online = useSession((x) => !!x.refreshToken);
  return (
    <Paper elevation={0} sx={{ p: 3 }}>
      <Typography variant="subtitle1">Sair da conta</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>{online ? 'Desconecta este aparelho. Suas mesas continuam salvas na conta e voltam quando você entrar de novo.' : 'Volta para a tela de entrada. Os dados deste aparelho continuam salvos.'}</Typography>
      <Button variant="outlined" onClick={() => { if (confirm(online ? 'Sair da conta? Os dados dela serão apagados deste aparelho (continuam no servidor).' : 'Voltar para a tela de entrada?')) { if (online) void logout(() => useApp.getState().resetDemo()); else useApp.getState().resetDemo(); } }}>Sair da conta</Button>
    </Paper>
  );
}

function Profile() {
  const { c } = useM3();
  const meId = useApp((s) => s.meId), me = useApp((s) => s.users.find((u) => u.id === s.meId))!;
  const update = useApp((s) => s.updateProfile);
  const users = useApp((s) => s.users);
  const file = useRef<HTMLInputElement>(null);
  const [handle, setH] = useState(me.handle ?? ''); const [hMsg, setHMsg] = useState('');
  const saveHandle = () => { const r = useApp.getState().setHandle(handle); setHMsg(r === 'ok' ? 'Identificador atualizado.' : r === 'taken' ? 'Esse identificador já está em uso.' : 'Use pelo menos 3 letras, números ou _.'); if (r === 'ok') setH(useApp.getState().users.find((u) => u.id === meId)?.handle ?? handle); };
  return (
    <Stack spacing={2} sx={{ width: '100%' }}>
      <Paper elevation={0} sx={{ p: 3 }}>
        <Stack direction="row" spacing={3} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 2 }}>
          <UserAvatar id={meId} size={88} />
          <Box>
            <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
              <Button variant="outlined" onClick={() => file.current?.click()}>{me.avatarUri ? 'Trocar foto' : 'Enviar foto'}</Button>
              {me.avatarUri && <Button onClick={() => update({ avatarUri: undefined })}>Remover foto</Button>}
            </Stack>
            <input ref={file} type="file" accept="image/*" hidden aria-label="foto do perfil" onChange={async (e) => { const f = e.target.files?.[0]; if (f) update({ avatarUri: (await readImage(f, 256)).uri }); }} />
            <Typography variant="caption" color="text.secondary">Cor do avatar (quando não há foto)</Typography>
            <Stack direction="row" spacing={0.75} sx={{ mt: 0.5 }}>
              <Box component="button" aria-label="cor automática" onClick={() => update({ avatarColor: undefined })} sx={{ width: 26, height: 26, borderRadius: '50%', border: `2px solid ${!me.avatarColor ? c.primary : c.outlineVariant}`, bgcolor: 'transparent', cursor: 'pointer', p: 0, fontSize: 11 }}>∅</Box>
              {TABLE_COLORS.map((col) => <Box key={col} component="button" aria-label={`cor ${col}`} onClick={() => update({ avatarColor: col })} sx={{ width: 26, height: 26, borderRadius: '50%', bgcolor: col, border: `3px solid ${me.avatarColor === col ? c.onSurface : 'transparent'}`, cursor: 'pointer', p: 0 }} />)}
            </Stack>
          </Box>
        </Stack>
      </Paper>
      <Paper elevation={0} sx={{ p: 3 }}>
        <Stack spacing={2}>
          <TextField label="Nome" value={me.name} onChange={(e) => update({ name: e.target.value })} helperText="Como você aparece em convites e listas." />
          <Stack direction="row" spacing={1}><TextField fullWidth label="Identificador (@)" value={handle} onChange={(e) => { setH(e.target.value); setHMsg(''); }} onKeyDown={(e) => e.key === 'Enter' && saveHandle()} helperText={hMsg || 'É como os amigos te encontram.'} error={!!hMsg && !hMsg.endsWith('atualizado.')} /><Button variant="outlined" disabled={handle.replace(/^@/, '') === (me.handle ?? '')} onClick={saveHandle} sx={{ alignSelf: 'flex-start', mt: 0.5 }}>Salvar</Button></Stack>
          <TextField label="Nome de exibição" value={me.displayName ?? ''} onChange={(e) => update({ displayName: e.target.value || undefined })} helperText="Opcional: se preenchido, substitui o nome nos avatares e conversas." />
          <TextField label="Pronomes" placeholder="ele/dele, ela/dela, elu/delu…" value={me.pronouns ?? ''} onChange={(e) => update({ pronouns: e.target.value || undefined })} />
          <TextField label="Sobre você" multiline minRows={3} value={me.bio ?? ''} onChange={(e) => update({ bio: e.target.value || undefined })} />
          <Autocomplete options={zones()} value={me.timezone ?? null} onChange={(_, v) => update({ timezone: v ?? undefined })} renderInput={(p) => <TextField {...p} label="Fuso horário" helperText="Usado para mostrar o horário das sessões." />} />
        </Stack>
      </Paper>
      <Paper elevation={0} sx={{ p: 3 }}><InstallApp /></Paper>
      {!isCleanMode() && <Paper elevation={0} sx={{ p: 3 }}>
        <Typography variant="subtitle1" sx={{ mb: 1 }}>Contas neste dispositivo</Typography>
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
          {users.map((u) => <Chip key={u.id} avatar={<UserAvatar id={u.id} size={24} />} label={u.displayName || u.name} color={u.id === meId ? 'primary' : 'default'} variant={u.id === meId ? 'filled' : 'outlined'} onClick={() => useApp.getState().switchUser(u.id)} />)}
          <Chip label="+ Adicionar conta" variant="outlined" onClick={() => useApp.getState().createUser('Novo usuário')} />
        </Stack>
      </Paper>}
      <LogoutCard />
    </Stack>
  );
}

function MyLibrary() {
  const meId = useApp((s) => s.meId), mine = useApp((s) => s.users.find((u) => u.id === s.meId)), lib = mine?.library ?? NO_ITEMS;
  return <LibraryManager target={{ kind: 'user', id: meId }} items={lib} canEdit intro="Seus emojis e sons pessoais. Eles funcionam em conversas diretas e nas mesas cujos cargos permitem; os ligados a um personagem só valem nas mesas onde esse personagem está." />;
}

function Preferences() {
  const p = usePrefs();
  const [perm, setPerm] = useState(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  return (
    <Stack spacing={2} sx={{ width: '100%' }}>
      <Paper elevation={0} sx={{ p: 3 }}>
        <Typography variant="subtitle1" sx={{ mb: 1 }}>Aparência</Typography>
        <Typography variant="caption" color="text.secondary">Tema</Typography>
        <ToggleButtonGroup exclusive fullWidth size="small" value={p.theme} onChange={(_, v) => v && p.set({ theme: v })} sx={{ mb: 2, mt: 0.5 }}><ToggleButton value="system">Sistema</ToggleButton><ToggleButton value="light">Claro</ToggleButton><ToggleButton value="dark">Escuro</ToggleButton></ToggleButtonGroup>
        <Typography variant="caption" color="text.secondary">Densidade</Typography>
        <ToggleButtonGroup exclusive fullWidth size="small" value={p.density} onChange={(_, v) => v && p.set({ density: v })} sx={{ mt: 0.5 }}><ToggleButton value="comfortable">Confortável</ToggleButton><ToggleButton value="compact">Compacta</ToggleButton></ToggleButtonGroup>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Cada mesa também pode ter a sua cor (Configurações da mesa → Geral).</Typography>
      </Paper>
      <Paper elevation={0} sx={{ p: 3 }}>
        <Typography variant="subtitle1" sx={{ mb: 1 }}>Notificações</Typography>
        <FormControlLabel control={<Switch checked={p.reminders} onChange={(e) => p.set({ reminders: e.target.checked })} />} label="Lembretes de sessões agendadas" />
        <FormControlLabel control={<Switch checked={p.invites} onChange={(e) => p.set({ invites: e.target.checked })} />} label="Convites para mesas" />
        <FormControlLabel control={<Switch checked={p.mentions} onChange={(e) => p.set({ mentions: e.target.checked })} />} label="Menções e respostas" />
        {perm === 'default' && <Alert severity="info" sx={{ mt: 1 }} action={<Button color="inherit" size="small" onClick={async () => setPerm(await Notification.requestPermission())}>Permitir</Button>}>Permita notificações do navegador para receber lembretes mesmo com a aba em segundo plano.</Alert>}
        {perm === 'denied' && <Alert severity="warning" sx={{ mt: 1 }}>As notificações do navegador estão bloqueadas; os lembretes aparecerão só dentro do app.</Alert>}
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Estas preferências valem só para este dispositivo.</Typography>
      </Paper>
    </Stack>
  );
}

function Security() {
  const legal = usePrefs((x) => x.legal), legalAt = legal ? new Date(legal.at).toLocaleDateString('pt-BR') : '—';
  const nav = useNavigate();
  const me = useApp((s) => s.users.find((u) => u.id === s.meId))!, users = useApp((s) => s.users);
  const { setEmail, exportMyData, deleteAccount } = useApp.getState();
  const [email, setMail] = useState(me.email ?? '');
  const [cur, setCur] = useState(''), [next, setNext] = useState(''), [rep, setRep] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [del, setDel] = useState(false), [confirm, setConfirm] = useState('');
  const submitPw = async () => {
    if (next !== rep) return setMsg({ ok: false, t: 'A confirmação não é igual à nova senha.' });
    let r: 'ok' | 'weak' | 'wrong';
    try { r = await changePassword(me.credential || remoteEnabled() ? cur : null, next); } catch { return setMsg({ ok: false, t: 'Sem conexão com o servidor.' }); }
    setMsg(r === 'ok' ? { ok: true, t: remoteEnabled() && signedInRemote() ? 'Senha atualizada na sua conta.' : 'Senha atualizada neste dispositivo.' } : r === 'weak' ? { ok: false, t: 'Use pelo menos 8 caracteres.' } : { ok: false, t: 'A senha atual está incorreta.' });
    if (r === 'ok') { setCur(''); setNext(''); setRep(''); }
  };
  const download = () => { const blob = new Blob([JSON.stringify(exportMyData(), null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `td-meus-dados-${me.name.toLowerCase().replace(/\W+/g, '-')}.json`; a.click(); URL.revokeObjectURL(a.href); };
  return (
    <Stack spacing={2} sx={{ width: '100%' }}>
      <Paper elevation={0} sx={{ p: 3 }}>
        <Typography variant="subtitle1" sx={{ mb: 2 }}>E-mail</Typography>
        <Stack direction="row" spacing={1}><TextField fullWidth type="email" label="E-mail" value={email} onChange={(e) => setMail(e.target.value)} helperText="Será confirmado quando o app estiver conectado ao servidor." /><Button variant="outlined" disabled={email.trim() === (me.email ?? '')} onClick={() => setEmail(email)} sx={{ alignSelf: 'flex-start', mt: 0.5 }}>Salvar</Button></Stack>
      </Paper>
      <Paper elevation={0} sx={{ p: 3 }}>
        <Typography variant="subtitle1" sx={{ mb: 2 }}>{me.credential ? 'Alterar senha' : 'Definir senha'}</Typography>
        <Stack spacing={2}>
          {me.credential && <TextField type="password" label="Senha atual" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" />}
          <TextField type="password" label="Nova senha" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" helperText="Mínimo de 8 caracteres." />
          <TextField type="password" label="Confirmar nova senha" value={rep} onChange={(e) => setRep(e.target.value)} autoComplete="new-password" />
          {msg && <Alert severity={msg.ok ? 'success' : 'error'}>{msg.t}</Alert>}
          <Box><Button variant="contained" disabled={!next} onClick={submitPw}>{me.credential ? 'Alterar senha' : 'Definir senha'}</Button></Box>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>Neste dispositivo guardamos apenas um resumo (hash com sal) para conferir a senha atual offline.</Typography>
      </Paper>
      <LogoutCard />
      <Paper elevation={0} sx={{ p: 3 }}>
        <Typography variant="subtitle1">Documentos legais</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>Aceitos neste aparelho em {legalAt}.</Typography>
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}><Button size="small" href="/termos" target="_blank">Termos de Uso</Button><Button size="small" href="/privacidade" target="_blank">Privacidade</Button><Button size="small" href="/cookies" target="_blank">Cookies</Button></Stack>
      </Paper>
      <Paper elevation={0} sx={{ p: 3 }}>
        <Typography variant="subtitle1">Seus dados</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>Baixe perfil, personagens, notas, sistemas e eventos criados por você em um arquivo JSON (sem a senha).</Typography>
        <Button variant="outlined" onClick={download}>Exportar meus dados</Button>
      </Paper>
      <Paper elevation={0} sx={{ p: 3, borderColor: 'error.main' }}>
        <Typography variant="subtitle1" color="error">Apagar conta</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>Remove seu perfil, personagens, notas, conversas diretas e as mesas que você criou (com wikis e calendário). Você será removido das demais mesas. Não dá para desfazer.</Typography>
        <Button color="error" variant="outlined" disabled={users.length < 2} onClick={() => { setConfirm(''); setDel(true); }}>Apagar minha conta…</Button>
        {users.length < 2 && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Crie ou entre em outra conta antes de apagar esta (menu do avatar → Adicionar conta).</Typography>}
      </Paper>
      <Dialog open={del} onClose={() => setDel(false)} fullWidth maxWidth="xs">
        <DialogTitle>Apagar conta?</DialogTitle>
        <DialogContent><DialogContentText sx={{ mb: 2 }}>Digite <b>{me.name}</b> para confirmar.</DialogContentText><TextField autoFocus fullWidth value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="confirmar nome" /></DialogContent>
        <DialogActions><Button onClick={() => setDel(false)}>Cancelar</Button><Button color="error" variant="contained" disabled={confirm !== me.name} onClick={() => { deleteAccount(); setDel(false); nav('/settings'); }}>Apagar definitivamente</Button></DialogActions>
      </Dialog>
    </Stack>
  );
}

function Sync() {
  const { c } = useM3();
  const outbox = useApp((s) => s.outbox);
  const { flushOutbox, resetDemo } = useApp.getState();
  const account = useSession((x) => (x.refreshToken ? x.email ?? 'conectada' : null)), status = useSession((x) => x.status);
  const left = useSession((x) => x.legacyUserId) && account ? localLeftovers() : null;
  const [importing, setImporting] = useState(false), [impMsg, setImpMsg] = useState<string | null>(null), [auth, setAuth] = useState(false);
  useEffect(() => { if (account) setAuth(false); }, [account]);
  const rest = outbox.filter((o) => REST_ONLY.includes(o.entity)).length;
  return (
    <Stack spacing={2} sx={{ width: '100%' }}>
      <Paper elevation={0} sx={{ p: 3 }}>
        <Typography variant="subtitle1">Sincronização</Typography>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, my: 1 }}><Typography variant="h3" sx={{ color: c.primary }}>{outbox.length}</Typography><Typography color="text.secondary">alterações aguardando o servidor</Typography></Box>
        {!remoteEnabled() && <Alert severity="info" sx={{ mb: 2 }}>Nenhum servidor configurado: o app funciona 100% offline com os dados deste dispositivo.</Alert>}
        {remoteEnabled() && !account && <Alert severity="info" sx={{ mb: 2 }}>Você está no modo local (sem conta). Os dados ficam só neste navegador.</Alert>}
        {account && <Alert severity={status === 'online' ? 'success' : 'warning'} sx={{ mb: 2 }}>{status === 'online' ? 'Conectado' : status === 'connecting' ? 'Conectando…' : 'Sem conexão: as mudanças ficam guardadas e vão quando voltar'} · conta {account}{rest ? ` · ${rest} alterações de mesas, sistemas ou perfil ainda só neste aparelho` : ''}</Alert>}
        {account && left && <Alert severity="info" sx={{ mb: 2 }} action={<Button color="inherit" size="small" disabled={importing} onClick={async () => { setImporting(true); try { const r = await importLocal(); setImpMsg(r.errors.length ? `${r.errors.length} itens não puderam ser importados.` : 'Dados importados para a sua conta.'); } catch { setImpMsg('Não foi possível importar agora.'); } finally { setImporting(false); } }}>{importing ? 'Importando…' : 'Importar'}</Button>}>Este aparelho tem dados criados sem conta ({Object.entries(left.counts).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`).join(', ')}). Quer levá-los para a sua conta?</Alert>}
        {impMsg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setImpMsg(null)}>{impMsg}</Alert>}
        <Stack direction="row" spacing={1}>
          {remoteEnabled() && !account && <Button variant="contained" onClick={() => setAuth(true)}>Criar conta ou entrar</Button>}
          <Button variant="outlined" disabled={!hasSyncAdapter() || !outbox.length} onClick={() => flushOutbox()}>Sincronizar agora</Button>
          {account && <Button color="error" onClick={() => { if (confirm('Sair da conta? Os dados dela serão apagados deste aparelho (continuam no servidor).')) void logout(() => useApp.getState().resetDemo()); }}>Sair da conta</Button>}
        </Stack>
      </Paper>
      {!isCleanMode() && <Paper elevation={0} sx={{ p: 3 }}>
        <Typography variant="subtitle1">Demonstração</Typography>
        <Typography variant="body2" sx={{ my: 1 }}>Troque de conta pelo avatar na barra lateral para testar mestre e jogador. Restaurar apaga os dados locais e recarrega os exemplos.</Typography>
        <Button color="error" onClick={() => { if (confirm('Restaurar dados de exemplo?')) resetDemo(); }}>Restaurar dados de exemplo</Button>
      </Paper>}
      <Dialog open={auth} onClose={() => setAuth(false)} fullWidth maxWidth="xs" slotProps={{ paper: { sx: { bgcolor: 'transparent', boxShadow: 'none', backgroundImage: 'none' } } }}><Welcome embedded onClose={() => setAuth(false)} /></Dialog>
    </Stack>
  );
}

export function SettingsPage() {
  const { section } = useParams();
  const nav = useNavigate();
  const sec = (SECTIONS.some(([k]) => k === section) ? section : 'conta') as Sec;
  return (
    <Box sx={{ maxWidth: 720, mx: 'auto' }}>
      <PageHeader title="Configurações e conta" subtitle="Perfil, preferências deste dispositivo, segurança e dados" />
      <Tabs value={sec} onChange={(_, v) => nav(`/settings/${v}`)} variant="scrollable" sx={{ mb: 3 }}>{SECTIONS.map(([k, l]) => <Tab key={k} value={k} label={l} />)}</Tabs>
      {sec === 'conta' && <Profile />}{sec === 'biblioteca' && <MyLibrary />}{sec === 'preferencias' && <Preferences />}{sec === 'seguranca' && <Security />}{sec === 'sync' && <Sync />}
    </Box>
  );
}
