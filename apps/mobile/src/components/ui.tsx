import type React from 'react';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Polygon } from 'react-native-svg';
import { Appbar, Avatar, Button, Dialog, FAB, Icon, IconButton, Menu, Modal, Portal, Text, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { initials } from '@td/theme';
import { useApp } from '@td/core';
import { useM3 } from '../theme';
import { CallStrip } from '../features/voice/CallBar';

/* ---------- Capas e avatares ---------- */
export function Cover({ seed, height = 90, children, banner, accentColor }: { seed: string; height?: number; children?: ReactNode; banner?: { uri?: string; color?: string }; accentColor?: string }) {
  const { accent } = useM3();
  const a = accent(seed, banner?.color ?? accentColor);
  return (
    <View style={{ height, backgroundColor: a.container, overflow: 'hidden' }}>
      {banner?.uri ? <><Image source={{ uri: banner.uri }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" /><View style={{ position: 'absolute', width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.35)' }} /></> : <Svg width="100%" height="100%" viewBox="0 0 200 120" preserveAspectRatio="xMaxYMax slice" style={{ position: 'absolute' }}>
        {Array.from({ length: 40 }, (_, i) => <Circle key={i} cx={(i % 10) * 20 + 4} cy={Math.floor(i / 10) * 30 + 6} r={1.4} fill={a.solid} opacity={0.3} />)}
        <Polygon points="150,32 190,54 190,96 150,118 110,96 110,54" fill="none" stroke={a.solid} strokeWidth={2} opacity={0.5} />
        <Polygon points="150,32 190,96 110,96" fill="none" stroke={a.solid} strokeWidth={2} opacity={0.5} />
      </Svg>}
      {children && <View style={{ flex: 1 }}>{children}</View>}
    </View>
  );
}
export const Thumb = ({ height = 90, seed = 'x' }: { height?: number; seed?: string }) => <Cover seed={seed} height={height} />;

export function Monogram({ seed, label, size = 48 }: { seed: string; label: string; size?: number }) {
  const { accent } = useM3(); const a = accent(seed);
  return <Avatar.Text size={size} label={initials(label)} style={{ backgroundColor: a.container }} color={a.onContainer} labelStyle={{ fontWeight: '500' }} />;
}
export function UserAvatar({ id, size = 36 }: { id: string; size?: number }) {
  const user = useApp((s) => s.users.find((u) => u.id === id));
  const { accent } = useM3(); const a = accent(id, user?.avatarColor);
  if (user?.avatarUri) return <Avatar.Image size={size} source={{ uri: user.avatarUri }} />;
  return <Avatar.Text size={size} label={initials(user?.displayName || user?.name || '?')} style={{ backgroundColor: a.solid }} color={a.onSolid} />;
}
export function AvatarStack({ ids, size = 28, max = 4 }: { ids: string[]; size?: number; max?: number }) {
  const t = useTheme();
  const shown = ids.slice(0, max), extra = ids.length - shown.length;
  return (
    <View style={{ flexDirection: 'row' }}>
      {shown.map((id, i) => <View key={id} style={{ marginLeft: i ? -size * 0.3 : 0, borderRadius: size, borderWidth: 2, borderColor: t.colors.surface }}><UserAvatar id={id} size={size} /></View>)}
      {extra > 0 && <View style={{ marginLeft: -size * 0.3 }}><Avatar.Text size={size} label={`+${extra}`} /></View>}
    </View>
  );
}

/* ---------- Estrutura ---------- */
export function Screen({ title, subtitle, back, actions, children, scroll = true, fab, large, padded = true }: {
  title: string; subtitle?: string; back?: boolean; actions?: ReactNode; children: ReactNode; scroll?: boolean; fab?: { label: string; icon?: string; onPress: () => void }; large?: boolean; padded?: boolean;
}) {
  const t = useTheme(); const router = useRouter();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null); const born = useRef(Date.now());
  // ao entrar na tela, começa no topo (o conteúdo que carrega depois não deve empurrar a rolagem para baixo)
  useEffect(() => { ref.current?.scrollTo({ y: 0, animated: false }); }, []);
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background }}>
      <Appbar.Header mode="small" style={{ backgroundColor: t.colors.background, height: 56 }}>
        {back && <Appbar.BackAction onPress={() => router.back()} />}
        <Appbar.Content title={title} subtitle={subtitle} titleStyle={{ fontSize: 22, lineHeight: 28 }} />
        {actions}
      </Appbar.Header>
      {/* chamada em andamento: faixa no fluxo da tela, logo abaixo do título (não cobre conteúdo nem botões) */}
      <CallStrip />
      {scroll
        ? <ScrollView ref={ref} onContentSizeChange={() => { if (Date.now() - born.current < 700) ref.current?.scrollTo({ y: 0, animated: false }); }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: fab ? 104 : 32 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        : <View style={{ flex: 1, padding: padded ? 16 : 0 }}>{children}</View>}
      {fab && <FAB icon={fab.icon ?? 'plus'} label={fab.label} onPress={fab.onPress} style={{ position: 'absolute', right: 16, bottom: 16 }} />}
    </View>
  );
}

export const Section = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
  <View style={{ gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text variant="titleMedium" style={{ flex: 1 }}>{title}</Text>{action}</View>
    {children}
  </View>
);

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  const { c } = useM3();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 8 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.secondaryContainer, alignItems: 'center', justifyContent: 'center' }}><Icon source="dice-d20-outline" size={40} color={c.onSecondaryContainer} /></View>
      <Text variant="titleMedium" style={{ textAlign: 'center' }}>{title}</Text>
      {body && <Text variant="bodyMedium" style={{ textAlign: 'center', opacity: 0.7 }}>{body}</Text>}
      {action}
    </View>
  );
}
export const Empty = ({ children }: { children: ReactNode }) => <EmptyState title={String(children)} />;

/* ---------- Formulários ---------- */
/** Lista suspensa em campo (rótulo pequeno em cima, valor embaixo com reticências). */
export function Select({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false); const { c } = useM3();
  const cur = options.find((o) => o.value === value)?.label ?? '—';
  return (
    <Menu visible={open} onDismiss={() => setOpen(false)} anchor={
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${cur}`} onPress={() => setOpen(true)} style={{ minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: c.outline, paddingLeft: 16, paddingRight: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}><Text variant="labelSmall" numberOfLines={1} style={{ color: c.onSurfaceVariant }}>{label}</Text><Text variant="bodyLarge" numberOfLines={1}>{cur}</Text></View>
        <Icon source="menu-down" size={24} color={c.onSurfaceVariant} />
      </Pressable>}>
      {options.map((o) => <Menu.Item key={o.value} title={o.label} trailingIcon={o.value === value ? 'check' : undefined} onPress={() => { onChange(o.value); setOpen(false); }} />)}
    </Menu>
  );
}

export function FormDialog({ visible, title, onDismiss, onSubmit, submitLabel = 'Salvar', disabled, children }: { visible: boolean; title: string; onDismiss: () => void; onSubmit: () => void; submitLabel?: string; disabled?: boolean; children: ReactNode }) {
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={{ maxHeight: '85%' }}>
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.ScrollArea style={{ paddingHorizontal: 16 }}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingVertical: 12 }}>{children}</ScrollView></Dialog.ScrollArea>
        <Dialog.Actions><Button onPress={onDismiss}>Cancelar</Button><Button mode="contained" disabled={disabled} onPress={onSubmit}>{submitLabel}</Button></Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

export function Grid({ children, cols = 2 }: { children: ReactNode[] | ReactNode; cols?: number }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>{(Array.isArray(children) ? children : [children]).map((c, i) => <View key={i} style={{ width: `${100 / cols}%`, padding: 6 }}>{c}</View>)}</View>;
}

/** Passo −/+ rotulado (posição, tamanho, raio…): pílula com o valor no meio. */
export function Stepper({ label, value, onChange, step = 1, min = -9999, max = 9999, unit = '' }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; unit?: string }) {
  const { c } = useM3();
  const go = (d: number) => onChange(Math.min(max, Math.max(min, +(value + d * step).toFixed(2))));
  const btn = (icon: string, d: number, off: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${d > 0 ? 'mais' : 'menos'}`} disabled={off} onPress={() => go(d)} style={{ width: 44, height: 40, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : 1 }}><Icon source={icon} size={20} color={c.onSurface} /></Pressable>
  );
  return (
    <View style={{ flex: 1, minWidth: 132, gap: 4 }}>
      <Text variant="labelMedium" numberOfLines={1} style={{ opacity: 0.75, marginLeft: 4 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 40, borderRadius: 20, backgroundColor: c.surfaceContainerHighest }}>
        {btn('minus', -1, value <= min)}
        <Text variant="titleSmall" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>{value}{unit}</Text>
        {btn('plus', 1, value >= max)}
      </View>
    </View>
  );
}

/** Folha que sobe de baixo (menus de adicionar, folha, código…). */
export function BottomSheet({ visible, onDismiss, title, children, height }: { visible: boolean; onDismiss: () => void; title?: string; children: ReactNode; height?: number | `${number}%` }) {
  const { c } = useM3();
  return (
    <Portal>
      <Modal visible={visible} onDismiss={onDismiss} style={{ justifyContent: 'flex-end', margin: 0 }} contentContainerStyle={{ backgroundColor: c.surfaceContainerLow, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '88%', ...(height ? { height } : {}) }}>
        <View style={{ alignItems: 'center', paddingTop: 8 }}><View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: c.outlineVariant }} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 4, minHeight: 48 }}>
          <Text variant="titleLarge" style={{ flex: 1 }}>{title}</Text>
          <IconButton icon="close" accessibilityLabel="fechar" onPress={onDismiss} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 28, gap: 14 }}>{children}</ScrollView>
      </Modal>
    </Portal>
  );
}

/* ---------- Abas e escolhas (substituem a barra segmentada) ---------- */
export interface TabDef { value: string; label?: string; icon?: string; badge?: number }
/** Abas M3 com indicador sublinhado. Com muitas abas, rolam na horizontal. */
export function Tabs({ value, onChange, tabs, scroll }: { value: string; onChange: (v: string) => void; tabs: TabDef[]; scroll?: boolean }) {
  const { c } = useM3();
  const body = tabs.map((t) => {
    const on = t.value === value;
    return (
      <Pressable key={t.value} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label} onPress={() => onChange(t.value)}
        style={{ flex: scroll ? undefined : 1, minWidth: scroll ? 84 : undefined, paddingHorizontal: scroll ? 16 : 4, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {!!t.icon && <Icon source={t.icon} size={18} color={on ? c.primary : c.onSurfaceVariant} />}
          {!!t.label && <Text variant="labelLarge" numberOfLines={1} style={{ color: on ? c.primary : c.onSurfaceVariant }}>{t.label}</Text>}
          {!!t.badge && <View style={{ minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: c.onPrimary, fontSize: 11, lineHeight: 14 }}>{t.badge}</Text></View>}
        </View>
        <View style={{ position: 'absolute', bottom: 0, left: '15%', right: '15%', height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: on ? c.primary : 'transparent' }} />
      </Pressable>
    );
  });
  const bar = { borderBottomWidth: 1, borderBottomColor: c.outlineVariant } as const;
  return scroll
    ? <View style={bar}><ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist">{body}</ScrollView></View>
    : <View accessibilityRole="tablist" style={[{ flexDirection: 'row' }, bar]}>{body}</View>;
}

/** Escolha única em fichas redondas (opções de um controle: alinhamento, tema, repetição…). */
export function Choice({ value, onChange, options, wrap = true }: { value: string; onChange: (v: string) => void; options: TabDef[]; wrap?: boolean }) {
  const { c } = useM3();
  const body = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={o.label ?? o.value} onPress={() => onChange(o.value)}
        style={{ height: 36, minWidth: o.label ? undefined : 44, paddingHorizontal: 14, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: on ? c.secondaryContainer : 'transparent', borderWidth: 1, borderColor: on ? 'transparent' : c.outlineVariant }}>
        {!!o.icon && <Icon source={o.icon} size={18} color={on ? c.onSecondaryContainer : c.onSurfaceVariant} />}
        {!!o.label && <Text variant="labelLarge" numberOfLines={1} style={{ color: on ? c.onSecondaryContainer : c.onSurface }}>{o.label}</Text>}
      </Pressable>
    );
  });
  return wrap ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{body}</View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{body}</ScrollView>;
}

/** Compatível com o SegmentedButtons do Paper: com rótulos vira abas; só com ícones (ou kind="choice") vira fichas. */
export function SegmentedButtons({ value, onValueChange, buttons, kind }: { value: string; onValueChange: (v: string) => void; buttons: TabDef[]; kind?: 'tabs' | 'choice'; density?: string }) {
  const choice = kind === 'choice' || buttons.some((b) => !b.label);
  return choice ? <Choice value={value} onChange={onValueChange} options={buttons} /> : <Tabs value={value} onChange={onValueChange} tabs={buttons} scroll={buttons.length > 4} />;
}
