import type React from 'react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, TextInput as RNInput, View } from 'react-native';
import { IconButton, Text, useTheme } from 'react-native-paper';
import * as DocumentPicker from 'expo-document-picker';
import { Attachment, dayLabel, mediaUrl, remoteEnabled, sameDay, useApp, userName } from '@td/core';
import { EmojiPicker, EmojiText } from './Emoji';
import { UserAvatar } from './ui';
import { useM3 } from '../theme';

const time = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

const MAX_BYTES = 25 * 1024 * 1024;
const fmtSize = (n: number) => n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
const newId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Anexo numa mensagem: imagem inline; vídeo, áudio e outros como cartão que abre o arquivo. */
function AttachmentView({ a: a0 }: { a: Attachment }) {
  const t = useTheme();
  // anexo de outra pessoa (veio do servidor): o endereço é pedido ao servidor, de curta duração
  const [signed, setSigned] = useState<string | null | undefined>(undefined);
  useEffect(() => { if (a0.uri || !remoteEnabled()) return; let live = true; void mediaUrl(a0.id).then((u) => live && setSigned(u)); return () => { live = false; }; }, [a0.id, a0.uri]);
  const a = a0.uri ? a0 : signed ? { ...a0, uri: signed } : a0;
  if (!a.uri) return <View style={{ padding: 8, borderRadius: 10, backgroundColor: t.colors.surfaceVariant }}><Text variant="labelMedium" numberOfLines={1}>{a.name}</Text><Text variant="labelSmall" style={{ opacity: 0.7 }}>Arquivo indisponível neste dispositivo ({fmtSize(a.size)})</Text></View>;
  if (a.mime.startsWith('image/')) return <Image source={{ uri: a.uri }} accessibilityLabel={a.name} resizeMode="cover" style={{ width: 220, height: a.w && a.h ? Math.min(260, 220 * (a.h / a.w)) : 160, borderRadius: 10 }} />;
  const icon = a.mime.startsWith('video/') ? '🎞️' : a.mime.startsWith('audio/') ? '🎵' : '📄';
  return (
    <Pressable onPress={() => { Linking.openURL(a.uri!).catch(() => undefined); }} accessibilityRole="button" accessibilityLabel={`abrir ${a.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 10, backgroundColor: t.colors.surfaceVariant, minWidth: 180 }}>
      <Text style={{ fontSize: 20 }}>{icon}</Text>
      <View style={{ flex: 1 }}><Text variant="labelMedium" numberOfLines={1}>{a.name}</Text><Text variant="labelSmall" style={{ opacity: 0.7 }}>{fmtSize(a.size)} · toque para abrir</Text></View>
    </Pressable>
  );
}

export function ChatThread({ conversationId, height, canSend = true, tableId = null }: { conversationId: string; height?: number; canSend?: boolean; tableId?: string | null }) {
  const t = useTheme(); const { c } = useM3();
  const messages = useApp((s) => s.messages), users = useApp((s) => s.users), meId = useApp((s) => s.meId), send = useApp((s) => s.sendMessage);
  const [text, setText] = useState('');
  const [pending, setPending] = useState<Attachment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const list = messages.filter((m) => m.conversationId === conversationId);
  const submit = () => { if (!text.trim() && !pending.length) return; send(conversationId, text, pending); setText(''); setPending([]); setError(null); };
  const attach = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true, type: '*/*' });
      if (r.canceled) return;
      const ok: Attachment[] = []; setError(null);
      for (const f of r.assets) {
        if ((f.size ?? 0) > MAX_BYTES) { setError(`“${f.name}” passa de ${fmtSize(MAX_BYTES)}.`); continue; }
        ok.push({ id: newId(), name: f.name, mime: f.mimeType ?? 'application/octet-stream', size: f.size ?? 0, uri: f.uri });
      }
      setPending((p) => [...p, ...ok]);
    } catch { setError('Não foi possível abrir o seletor de arquivos.'); }
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={height ? { height } : { flex: 1 }}>
      <ScrollView ref={ref} style={{ flex: 1 }} onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ padding: 12, paddingBottom: 4, flexGrow: 1 }}>
        {list.length === 0 && <Text style={{ opacity: 0.6, alignSelf: 'center', marginTop: 40 }}>Diga olá 👋</Text>}
        {list.map((m, i) => {
          const prev = list[i - 1], newDay = !prev || !sameDay(prev.at, m.at);
          const mine = m.authorId === meId, first = newDay || prev.authorId !== m.authorId || m.at - prev.at > 10 * 60000;   // agrupa por autor, dia e intervalo
          return (
            <Fragment key={m.id}>
            {newDay && <View accessibilityRole="header" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, marginBottom: 2 }}><View style={{ flex: 1, height: 1, backgroundColor: c.outlineVariant }} /><Text variant="labelSmall" style={{ color: c.onSurfaceVariant }}>{dayLabel(m.at)}</Text><View style={{ flex: 1, height: 1, backgroundColor: c.outlineVariant }} /></View>}
            <View style={{ flexDirection: mine ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 8, marginTop: first ? 12 : 2, maxWidth: '86%', alignSelf: mine ? 'flex-end' : 'flex-start' }}>
              {!mine && <View style={{ width: 28 }}>{first ? <UserAvatar id={m.authorId} size={28} /> : null}</View>}
              <View style={{ flexShrink: 1, paddingHorizontal: 14, paddingVertical: 8, gap: 6, backgroundColor: mine ? c.primaryContainer : c.surfaceContainerHigh, borderRadius: 20, borderBottomRightRadius: mine ? 6 : 20, borderBottomLeftRadius: mine ? 20 : 6 }}>
                {!mine && first && <Text variant="labelSmall" style={{ fontWeight: '700', color: c.onSurface }}>{userName(users, m.authorId)}</Text>}
                {m.attachments?.map((a) => <AttachmentView key={a.id} a={a} />)}
                {!!m.text && <Text style={{ color: mine ? c.onPrimaryContainer : c.onSurface }}><EmojiText text={m.text} tableId={tableId} authorId={m.authorId} /></Text>}
                <Text variant="labelSmall" style={{ opacity: 0.6, textAlign: 'right', fontSize: 10, color: mine ? c.onPrimaryContainer : c.onSurface }}>{time(m.at)}{!m.synced ? ' · ⏳' : ''}</Text>
              </View>
            </View>
            </Fragment>
          );
        })}
      </ScrollView>
      {!!error && <Text variant="labelSmall" style={{ color: t.colors.error, paddingHorizontal: 16 }}>{error}</Text>}
      {pending.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 12, paddingVertical: 6 }}>
        {pending.map((a) => <Pressable key={a.id} onPress={() => setPending((p) => p.filter((x) => x.id !== a.id))} accessibilityLabel={`remover ${a.name}`} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: c.secondaryContainer }}><Text variant="labelSmall" numberOfLines={1} style={{ maxWidth: 160, color: c.onSecondaryContainer }}>{a.name} ✕</Text></Pressable>)}
      </ScrollView>}
      {/* compositor em pílula, como na web */}
      <View style={{ flexDirection: 'row', alignItems: 'center', margin: 12, marginTop: 6, paddingHorizontal: 4, borderRadius: 28, backgroundColor: c.surfaceContainerHigh }}>
        <IconButton icon="paperclip" size={22} accessibilityLabel="anexar arquivo" disabled={!canSend} onPress={attach} style={{ margin: 0 }} />
        <EmojiPicker tableId={tableId} disabled={!canSend} onPick={(e) => setText((x) => x + e)} />
        <RNInput style={{ flex: 1, minHeight: 44, maxHeight: 120, paddingHorizontal: 6, paddingVertical: 12, textAlignVertical: 'center', color: c.onSurface, fontSize: 15, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) }} editable={canSend} multiline placeholder={canSend ? 'Mensagem' : 'Seu cargo não pode enviar aqui'} placeholderTextColor={c.onSurfaceVariant}
          value={text} onChangeText={setText} onSubmitEditing={submit} accessibilityLabel="mensagem" />
        <IconButton icon="send" mode="contained" size={20} accessibilityLabel="enviar" disabled={!canSend || (!text.trim() && !pending.length)} containerColor={c.primary} iconColor={c.onPrimary} onPress={submit} style={{ margin: 2 }} />
      </View>
    </KeyboardAvoidingView>
  );
}
