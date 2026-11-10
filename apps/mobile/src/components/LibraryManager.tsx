import { useState } from 'react';
import { Image, View } from 'react-native';
import { Button, Chip, IconButton, Surface, Text, TextInput } from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import { EMOJI_MAX_BYTES, LibItem, LibKind, SOUND_MAX_BYTES, dataBytes, normCode, useApp } from '@td/core';
import { FormDialog, Select, SegmentedButtons } from './ui';
import { pickAudio, playSound } from './sound';
import { Stepper } from './ui';
import { useM3 } from '../theme';

type Target = { kind: 'system' | 'table' | 'user'; id: string };

function ItemForm({ target, kind, initial, visible, onClose }: { target: Target; kind: LibKind; initial?: LibItem; visible: boolean; onClose: () => void }) {
  const { addLibItem, updateLibItem, removeLibItem } = useApp.getState();
  const meId = useApp((s) => s.meId), chars = useApp((s) => s.characters), tables = useApp((s) => s.tables);
  const [f, setF] = useState<{ name: string; code: string; uri: string; glyph: string; mode: string; volume: number; characterId: string } | null>(null);
  const [err, setErr] = useState('');
  if (visible && !f) setF({ name: initial?.name ?? '', code: initial?.code ?? '', uri: initial?.uri ?? '', glyph: initial?.glyph ?? '', mode: initial && !initial.glyph && initial.uri ? 'image' : 'glyph', volume: initial?.volume ?? 0.8, characterId: initial?.characterId ?? '' });
  if (!visible && f) { setF(null); setErr(''); }
  const mine = chars.filter((c) => c.ownerId === meId);
  const pickImage = async () => {
    if (!f) return; setErr('');
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.1, base64: true, allowsEditing: true, aspect: [1, 1] });
    const a = r.assets?.[0]; if (r.canceled || !a?.base64) return;
    const uri = `data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}`;
    if (dataBytes(uri) > EMOJI_MAX_BYTES) return setErr('Imagem muito grande (máx. ~140 KB).');
    setF({ ...f, uri, name: f.name || (a.fileName ?? '').replace(/\.[^.]+$/, '') });
  };
  const pickSound = async () => {
    if (!f) return; setErr('');
    try { const r = await pickAudio(); if (!r) return; if (r.size > SOUND_MAX_BYTES) return setErr('Áudio muito grande (máx. ~700 KB).'); setF({ ...f, uri: r.uri, name: f.name || r.name, code: f.code || normCode(r.name) }); } catch (e) { setErr(e instanceof Error ? e.message : 'Arquivo inválido'); }
  };
  const valid = !!f && !!f.name.trim() && (kind === 'sound' ? !!f.uri : f.mode === 'glyph' ? !!f.glyph.trim() : !!f.uri);
  return (
    <FormDialog visible={visible} title={`${initial ? 'Editar' : 'Adicionar'} ${kind === 'emoji' ? 'emoji' : 'som'}`} submitLabel="Salvar" disabled={!valid} onDismiss={onClose}
      onSubmit={() => {
        if (!f || !valid) return;
        const extra = { ...(kind === 'sound' ? { volume: f.volume } : {}), ...(target.kind === 'user' ? { characterId: f.characterId || null } : {}) };
        if (initial) updateLibItem(target, initial.id, { name: f.name.trim(), code: f.code.trim() || f.name, ...extra });
        else addLibItem(target, { kind, name: f.name.trim(), code: f.code.trim() || f.name, uri: kind === 'emoji' && f.mode === 'glyph' ? '' : f.uri, ...(kind === 'emoji' && f.mode === 'glyph' ? { glyph: f.glyph.trim() } : {}), ...extra });
        onClose();
      }}>
      {f && <>
        {!!err && <Text style={{ color: 'red' }}>{err}</Text>}
        {!initial && (kind === 'emoji' ? <>
          <SegmentedButtons value={f.mode} onValueChange={(v) => setF({ ...f, mode: v })} buttons={[{ value: 'glyph', label: 'Emoji de texto' }, { value: 'image', label: 'Imagem' }]} />
          {f.mode === 'glyph' ? <TextInput mode="outlined" label="Emoji" value={f.glyph} onChangeText={(v) => setF({ ...f, glyph: v })} placeholder="🎲" /> : <><Button mode="outlined" icon="image" onPress={pickImage}>{f.uri ? 'Trocar imagem' : 'Escolher imagem'}</Button>{!!f.uri && <Image source={{ uri: f.uri }} style={{ height: 64 }} resizeMode="contain" />}</>}
        </> : <View style={{ flexDirection: 'row', alignItems: 'center' }}><Button mode="outlined" icon="music" onPress={pickSound}>{f.uri ? 'Trocar áudio' : 'Escolher áudio'}</Button>{!!f.uri && <IconButton icon="play" accessibilityLabel="testar som" onPress={() => playSound(f.uri, f.volume)} />}</View>)}
        <TextInput mode="outlined" label="Nome" value={f.name} onChangeText={(v) => setF({ ...f, name: v, code: f.code || normCode(v) })} />
        <TextInput mode="outlined" label="Atalho" value={f.code} onChangeText={(v) => setF({ ...f, code: v })} autoCapitalize="none" right={<TextInput.Affix text={`:${normCode(f.code || f.name) || 'atalho'}:`} />} />
        {kind === 'sound' && <Stepper label="Volume" unit="%" value={Math.round(f.volume * 100)} step={10} min={10} max={100} onChange={(v) => setF({ ...f, volume: v / 100 })} />}
        {target.kind === 'user' && <Select label="Vale para" value={f.characterId} onChange={(v) => setF({ ...f, characterId: v })} options={[{ value: '', label: 'Avulso (qualquer lugar permitido)' }, ...mine.map((c) => ({ value: c.id, label: `${c.name}${c.tableId ? ` · ${tables.find((t) => t.id === c.tableId)?.name}` : ' · avulso'}` }))]} />}
        {initial && <Button textColor="red" onPress={() => { removeLibItem(target, initial.id); onClose(); }}>Excluir</Button>}
      </>}
    </FormDialog>
  );
}

export function LibraryManager({ target, items, canEdit, intro }: { target: Target; items: LibItem[]; canEdit: boolean; intro?: string }) {
  const { c } = useM3();
  const chars = useApp((s) => s.characters);
  const [tab, setTab] = useState<LibKind>('emoji'); const [dlg, setDlg] = useState<{ initial?: LibItem } | null>(null);
  const list = items.filter((i) => i.kind === tab);
  return (
    <View style={{ gap: 12 }}>
      {!!intro && <Text variant="bodySmall" style={{ opacity: 0.7 }}>{intro}</Text>}
      <SegmentedButtons value={tab} onValueChange={(v) => setTab(v as LibKind)} buttons={[{ value: 'emoji', label: `Emojis (${items.filter((i) => i.kind === 'emoji').length})` }, { value: 'sound', label: `Sons (${items.filter((i) => i.kind === 'sound').length})` }]} />
      {canEdit ? <Button mode="contained" icon="plus" onPress={() => setDlg({})}>{tab === 'emoji' ? 'Novo emoji' : 'Novo som'}</Button> : <Text style={{ opacity: 0.7 }}>Você pode ver, mas não editar esta biblioteca.</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {list.map((i) => {
          const ch = i.characterId ? chars.find((x) => x.id === i.characterId) : null;
          return (
            <Surface key={i.id} elevation={1} style={{ width: '48%', borderRadius: 16, padding: 12, alignItems: 'center', gap: 4 }}>
              <View style={{ height: 44, alignItems: 'center', justifyContent: 'center' }}>
                {i.kind === 'sound' ? <IconButton icon="play" mode="contained-tonal" accessibilityLabel={`tocar ${i.name}`} onPress={() => playSound(i.uri, i.volume ?? 1)} />
                  : i.glyph ? <Text style={{ fontSize: 32 }}>{i.glyph}</Text> : <Image source={{ uri: i.uri }} style={{ width: 40, height: 40 }} resizeMode="contain" />}
              </View>
              <Text variant="titleSmall" numberOfLines={1} onPress={() => canEdit && setDlg({ initial: i })}>{i.name}</Text>
              <Text variant="labelSmall" style={{ opacity: 0.7 }}>:{i.code}:</Text>
              {target.kind === 'user' && <Chip compact>{ch ? `👤 ${ch.name}` : 'Avulso'}</Chip>}
              {canEdit && <Button compact onPress={() => setDlg({ initial: i })}>Editar</Button>}
            </Surface>
          );
        })}
      </View>
      {list.length === 0 && <Text style={{ textAlign: 'center', opacity: 0.7, color: c.onSurface }}>{tab === 'emoji' ? 'Nenhum emoji ainda.' : 'Nenhum som ainda.'}</Text>}
      <ItemForm target={target} kind={tab} initial={dlg?.initial} visible={!!dlg} onClose={() => setDlg(null)} />
    </View>
  );
}
