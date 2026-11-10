import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import Svg, { Circle, Rect, Text as SvgText } from 'react-native-svg';
import { Button, Chip, IconButton, Text, TextInput, useTheme } from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import { AssetKind, AssetPreset, TokenGen, tokenSvg } from '@td/core';
import { FormDialog, Select, SegmentedButtons } from './ui';

/** Miniatura/desenho de um recurso: token gerado via SVG nativo; imagem importada via Image. */
export function AssetThumb({ a, size = 40 }: { a: { uri: string; gen?: TokenGen }; size?: number }) {
  if (a.gen) {
    return (
      <Svg width={size} height={size} viewBox="0 0 96 96">
        {a.gen.shape === 'circle' ? <Circle cx={48} cy={48} r={42} fill={a.gen.color} stroke="#fff" strokeWidth={5} /> : <Rect x={8} y={14} width={80} height={68} rx={10} fill={a.gen.color} stroke="#fff" strokeWidth={5} />}
        <SvgText x={48} y={58} textAnchor="middle" fontSize={30} fontWeight="bold" fill="#fff">{a.gen.text}</SvgText>
      </Svg>
    );
  }
  return <Image source={{ uri: a.uri }} style={{ width: size, height: size }} resizeMode="contain" />;
}

const COLORS = ['#1E5AA8', '#7B3FA0', '#2E7D4F', '#B8860B', '#B3261E', '#6E6E6E', '#8D5A2B', '#006A6A'];
const KINDS: { value: AssetKind; label: string }[] = [{ value: 'token', label: 'Token' }, { value: 'prop', label: 'Objeto' }, { value: 'image', label: 'Imagem / mapa' }];

export function AssetDialog({ visible, onDismiss, onAdd }: { visible: boolean; onDismiss: () => void; onAdd: (a: Omit<AssetPreset, 'id'>) => void }) {
  const [mode, setMode] = useState('image');
  const [name, setName] = useState(''); const [kind, setKind] = useState<AssetKind>('token'); const [color, setColor] = useState(COLORS[0]);
  const [img, setImg] = useState<{ uri: string; w: number; h: number } | null>(null);
  const reset = () => { setName(''); setImg(null); onDismiss(); };
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.4, base64: true });
    const a = r.assets?.[0];
    if (!r.canceled && a?.base64) { setImg({ uri: `data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}`, w: a.width, h: a.height }); if (!name) setName((a.fileName ?? '').replace(/\.[^.]+$/, '')); }
  };
  const shape = kind === 'prop' ? 'square' : 'circle';
  const ok = !!name.trim() && (mode === 'token' || !!img);
  return (
    <FormDialog visible={visible} title="Novo recurso" submitLabel="Adicionar" disabled={!ok} onDismiss={reset}
      onSubmit={() => { onAdd(mode === 'image' ? { name: name.trim(), kind, uri: img!.uri, w: img!.w, h: img!.h } : { name: name.trim(), kind, uri: tokenSvg(name, color, shape), w: 96, h: 96, gen: { color, shape, text: name.trim().slice(0, 2).toUpperCase() } }); reset(); }}>
      <SegmentedButtons value={mode} onValueChange={setMode} buttons={[{ value: 'image', label: 'Importar imagem' }, { value: 'token', label: 'Gerar token' }]} />
      <TextInput mode="outlined" dense label="Nome" value={name} onChangeText={setName} />
      <Select label="Tipo" value={kind} options={KINDS} onChange={(v) => setKind(v as AssetKind)} />
      {mode === 'image' ? (
        <View style={{ gap: 8 }}><Button mode="outlined" icon="image" onPress={pick}>{img ? 'Trocar imagem' : 'Escolher imagem'}</Button>{img && <AssetThumb a={img} size={96} />}</View>
      ) : (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{COLORS.map((c) => <Pressable key={c} accessibilityLabel={`cor ${c}`} onPress={() => setColor(c)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c, borderWidth: color === c ? 3 : 0, borderColor: '#fff', elevation: color === c ? 4 : 0 }} />)}</View>
          <AssetThumb a={{ uri: '', gen: { color, shape, text: (name || '?').slice(0, 2).toUpperCase() } }} size={72} />
        </View>
      )}
    </FormDialog>
  );
}

export function AssetGrid({ assets, onAdd, onRemove, canEdit = true }: { assets: AssetPreset[]; onAdd: (a: Omit<AssetPreset, 'id'>) => void; onRemove: (id: string) => void; canEdit?: boolean }) {
  const t = useTheme(); const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      {canEdit && <Button mode="contained" icon="plus" onPress={() => setOpen(true)}>Adicionar recurso</Button>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {assets.map((a) => (
          <View key={a.id} style={{ width: 104, padding: 8, borderRadius: 12, backgroundColor: t.colors.surfaceVariant, alignItems: 'center' }}>
            <AssetThumb a={a} size={56} />
            <Text variant="labelMedium" numberOfLines={1} style={{ marginTop: 4 }}>{a.name}</Text>
            <Text variant="labelSmall" style={{ opacity: 0.7 }}>{KINDS.find((k) => k.value === a.kind)?.label}</Text>
            {canEdit && <IconButton icon="close" size={14} accessibilityLabel={`remover ${a.name}`} onPress={() => onRemove(a.id)} style={{ position: 'absolute', top: -4, right: -4, margin: 0 }} />}
          </View>
        ))}
      </View>
      {assets.length === 0 && <Text style={{ opacity: 0.7 }}>Nenhum recurso ainda.</Text>}
      <AssetDialog visible={open} onDismiss={() => setOpen(false)} onAdd={onAdd} />
    </View>
  );
}
