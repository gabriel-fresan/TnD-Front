import { useState } from 'react';
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Table, manageInvite, signedInRemote } from '@td/core';

const linkOf = (code: string) => `${location.origin}/app/join/${code}`;

/** Código/link de convite da mesa: copiar, gerar um novo (o antigo deixa de valer), limitar validade/usos ou desligar. */
export function InviteManager({ table }: { table: Table }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [err, setErr] = useState<string | null>(null);
  const [hours, setHours] = useState(0), [uses, setUses] = useState(0);
  const online = signedInRemote(), on = !!table.inviteCode;
  const run = async (action: 'rotate' | 'off', ok: string) => {
    setBusy(true); setErr(null); setMsg(null);
    try { await manageInvite(table.id, action, { expiresInHours: hours, maxUses: uses }); setMsg(ok); }
    catch { setErr('Não foi possível agora. Confira a conexão e suas permissões.'); } finally { setBusy(false); }
  };
  const copy = async (text: string, what: string) => { try { await navigator.clipboard.writeText(text); setMsg(`${what} copiado.`); } catch { setErr('Não consegui copiar; selecione e copie manualmente.'); } };
  return (
    <Box>
      {on ? <>
        <Typography variant="h5" sx={{ letterSpacing: 4, my: 1 }} aria-label="código de convite">{table.inviteCode}</Typography>
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, mb: 1 }}>
          <Button size="small" variant="outlined" color="inherit" onClick={() => void copy(linkOf(table.inviteCode), 'Link')}>Copiar link</Button>
          <Button size="small" variant="outlined" color="inherit" onClick={() => void copy(table.inviteCode, 'Código')}>Copiar código</Button>
        </Stack>
        {(table.inviteMaxUses || table.inviteExpiresAt) && <Typography variant="caption" sx={{ display: 'block' }}>
          {table.inviteMaxUses ? `Usos: ${table.inviteUses ?? 0}/${table.inviteMaxUses}. ` : ''}{table.inviteExpiresAt ? `Vale até ${new Date(table.inviteExpiresAt).toLocaleString('pt-BR')}.` : ''}
        </Typography>}
      </> : <Typography variant="body2" sx={{ my: 1 }}>O convite por código está desligado: ninguém entra pelo código ou link.</Typography>}
      {online ? <>
        <Stack direction="row" spacing={1} sx={{ my: 1.5, flexWrap: 'wrap', rowGap: 1 }}>
          <TextField select size="small" label="Validade" value={hours} onChange={(e) => setHours(Number(e.target.value))} sx={{ minWidth: 140 }}>
            <MenuItem value={0}>Sem limite</MenuItem><MenuItem value={1}>1 hora</MenuItem><MenuItem value={24}>1 dia</MenuItem><MenuItem value={168}>7 dias</MenuItem>
          </TextField>
          <TextField select size="small" label="Usos" value={uses} onChange={(e) => setUses(Number(e.target.value))} sx={{ minWidth: 120 }}>
            <MenuItem value={0}>Ilimitado</MenuItem><MenuItem value={1}>1 uso</MenuItem><MenuItem value={5}>5 usos</MenuItem><MenuItem value={20}>20 usos</MenuItem>
          </TextField>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button size="small" variant="contained" disabled={busy} onClick={() => { if (!on || confirm('Gerar um novo código? O link e o código atuais deixam de funcionar.')) void run('rotate', on ? 'Novo código gerado.' : 'Convite ligado.'); }}>{on ? 'Gerar novo código' : 'Ligar convite'}</Button>
          {on && <Button size="small" color="error" disabled={busy} onClick={() => { if (confirm('Desligar o convite? Ninguém mais entra pelo código ou link.')) void run('off', 'Convite desligado.'); }}>Revogar e desligar</Button>}
        </Stack>
      </> : <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>Gerar, revogar e limitar convites precisa de uma conta online.</Typography>}
      {msg && <Alert severity="success" sx={{ mt: 1, py: 0 }} role="status">{msg}</Alert>}
      {err && <Alert severity="error" sx={{ mt: 1, py: 0 }} role="alert">{err}</Alert>}
    </Box>
  );
}
