import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Chip, IconButton, Menu, MenuItem, Paper, Snackbar, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography, ButtonBase } from '@mui/material';
import DriveFileMove from '@mui/icons-material/DriveFileMoveOutlined';
import Add from '@mui/icons-material/Add';
import { Channel, CharacterKind, Table, can, charactersInChannel, countFields, useApp } from '@td/core';
import { EmptyState, Monogram } from '../../components/ui';
import { topStats } from './CharactersPage';

/** Personagens (ou NPCs) de um canal da mesa: criar com a ficha escolhida e abrir/mover os existentes. */
export function TableCharacters({ table, section, channel }: { table: Table; section: 'pc' | 'npc'; channel: Channel }) {
  const nav = useNavigate();
  const chars = useApp((s) => s.characters), users = useApp((s) => s.users), systems = useApp((s) => s.systems), meId = useApp((s) => s.meId);
  const createCharacter = useApp((s) => s.createCharacter), moveCharacter = useApp((s) => s.moveCharacter);
  const [mv, setMv] = useState<{ el: HTMLElement; id: string } | null>(null);
  const siblings = table.channels.filter((c) => c.kind === channel.kind && c.id !== channel.id);
  const gm = can(table, meId, 'npcs.manage'), seeNpcs = can(table, meId, 'npcs.view'), canPc = can(table, meId, 'chars.create');
  const system = systems.find((s) => s.id === table.systemId);
  const variants = (system?.sheets ?? []).filter((x) => x.kind === 'type');
  const [name, setName] = useState(''); const [sheet, setSheet] = useState('');
  const [kind, setKind] = useState<CharacterKind>('npc');
  const [made, setMade] = useState<{ id: string; name: string } | null>(null);
  const allowed = section === 'npc' ? gm : canPc;
  const list = useMemo(() => charactersInChannel(chars, table, channel).filter((c) => c.kind === 'pc' || seeNpcs), [chars, table, channel, seeNpcs]);
  const create = () => {
    const n = name.trim(); if (!n || !allowed) return;
    const id = createCharacter({ name: n, kind: section === 'npc' ? (kind === 'pc' ? 'npc' : kind) : 'pc', tableId: table.id, systemId: table.systemId, channelId: channel.id, variantId: sheet || null });
    setName(''); setMade({ id, name: n });
  };
  const items = list.filter((c) => (section === 'pc' ? c.kind === 'pc' : c.kind !== 'pc'));
  return (
    <Stack spacing={3}>
      {!table.systemId && <Alert severity="info">Esta mesa ainda não tem sistema; as fichas ficam vazias até o mestre escolher um.</Alert>}
      {allowed && (
        <Paper elevation={0} component="form" onSubmit={(e) => { e.preventDefault(); create(); }} sx={{ p: 2, borderRadius: 3, display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField size="small" label={section === 'npc' ? 'Nome do NPC ou monstro' : 'Nome do personagem'} value={name} onChange={(e) => setName(e.target.value)} sx={{ flex: '1 1 220px' }} />
          {section === 'npc' && <ToggleButtonGroup size="small" exclusive value={kind} onChange={(_, v) => v && setKind(v)}><ToggleButton value="npc">NPC</ToggleButton><ToggleButton value="monster">Monstro</ToggleButton></ToggleButtonGroup>}
          {variants.length > 0 && (
            <TextField select size="small" label="Ficha" value={sheet} onChange={(e) => setSheet(e.target.value)} sx={{ minWidth: 200 }}>
              <MenuItem value="">Principal ({countFields(system!.template)} campos)</MenuItem>
              {variants.map((x) => <MenuItem key={x.id} value={x.id}>{x.name} ({countFields(x.template)} campos)</MenuItem>)}
            </TextField>
          )}
          <Button type="submit" variant="contained" startIcon={<Add />} disabled={!name.trim()}>Criar</Button>
        </Paper>
      )}
      <Box>
        <Typography variant="overline" color="text.secondary">{section === 'pc' ? 'Personagens dos jogadores' : 'NPCs e monstros · visíveis só para cargos com permissão'}</Typography>
        {items.length === 0 ? (
          <EmptyState title={section === 'pc' ? 'Nenhum personagem ainda' : 'Nenhum NPC ainda'} body={allowed ? 'Dê um nome acima e toque em Criar.' : section === 'pc' ? 'Quando os jogadores criarem personagens, eles aparecem aqui.' : 'O mestre ainda não adicionou NPCs neste canal.'} />
        ) : (
          <Box sx={{ display: 'grid', gap: 1.5, mt: 1, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
            {items.map((c) => (
              <Paper key={c.id} elevation={0} sx={{ borderRadius: 3, display: 'flex', alignItems: 'center' }}>
                <ButtonBase component={Link} to={`/characters/${c.id}`} sx={{ flex: 1, minWidth: 0, justifyContent: 'flex-start', gap: 1.5, p: 1.5, borderRadius: 3, textAlign: 'left' }}>
                  <Monogram seed={c.id} label={c.name} size={44} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle2" noWrap>{c.name}</Typography>
                    <Typography variant="caption" color="text.secondary" noWrap display="block">{c.ownerId === meId ? 'Seu' : users.find((u) => u.id === c.ownerId)?.name}{topStats(c, system).slice(0, 2).map((s) => ` · ${s.label.split(' ')[0]} ${s.value}`).join('')}</Typography>
                  </Box>
                  {c.kind !== 'pc' && <Chip size="small" label={c.kind === 'npc' ? 'NPC' : 'Monstro'} />}
                </ButtonBase>
                {siblings.length > 0 && (gm || c.ownerId === meId) && <IconButton size="small" aria-label={`mover ${c.name} para outro canal`} onClick={(e) => setMv({ el: e.currentTarget, id: c.id })} sx={{ mr: 0.5 }}><DriveFileMove fontSize="small" /></IconButton>}
              </Paper>
            ))}
          </Box>
        )}
      </Box>
      <Menu anchorEl={mv?.el} open={!!mv} onClose={() => setMv(null)}>{siblings.map((s) => <MenuItem key={s.id} onClick={() => { if (mv) moveCharacter(mv.id, s.id); setMv(null); }}>Mover para {s.name}</MenuItem>)}</Menu>
      <Snackbar open={!!made} autoHideDuration={5000} onClose={() => setMade(null)} message={made ? `“${made.name}” criado` : ''} action={<Button size="small" onClick={() => { if (made) nav(`/characters/${made.id}`); setMade(null); }}>Abrir ficha</Button>} />
    </Stack>
  );
}
