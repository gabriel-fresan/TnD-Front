import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Banner, Button, Chip, IconButton, Menu, Searchbar, Surface, Text, TextInput } from 'react-native-paper';
import { wikiSnippet, WikiPage, WikiScope, backlinks, extractTags, outline, scopeKey, unresolvedLinks, useApp, useWikiUi, userName } from '@td/core';
import { EmptyState, FormDialog, UserAvatar } from '../../components/ui';
import { useM3 } from '../../theme';
import { WikiView } from './WikiView';
import { useWiki } from './useWiki';

const snippet = (body: string) => wikiSnippet(body);

function Editor({ page, scope, folders, pages }: { page: WikiPage; scope: WikiScope; folders: string[]; pages: WikiPage[] }) {
  const savePage = useApp((s) => s.savePage);
  const [title, setTitle] = useState(page.title), [body, setBody] = useState(page.body), [folder, setFolder] = useState(page.folder ?? ''), [caret, setCaret] = useState(page.body.length);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef({ title, body, folder }); latest.current = { title, body, folder };
  const flush = () => { clearTimeout(timer.current); const l = latest.current; if (l.title !== page.title || l.body !== page.body || l.folder !== (page.folder ?? '')) savePage({ id: page.id, scope, title: l.title.trim() || 'Sem título', body: l.body, folder: l.folder.trim() }); };
  useEffect(() => () => flush(), [page.id]);
  const schedule = () => { clearTimeout(timer.current); timer.current = setTimeout(flush, 600); };
  const m = /\[\[([^\]]*)$/.exec(body.slice(0, caret));
  const sugg = m ? pages.filter((p) => p.id !== page.id && p.title.toLowerCase().includes(m[1].toLowerCase())).slice(0, 6) : [];
  const insert = (t: string) => { const before = body.slice(0, caret).replace(/\[\[[^\]]*$/, `[[${t}]]`); setBody(before + body.slice(caret)); setCaret(before.length); schedule(); };
  return (
    <View style={{ gap: 8 }}>
      <TextInput mode="flat" value={title} onChangeText={(v) => { setTitle(v); schedule(); }} onBlur={flush} placeholder="Título" style={{ backgroundColor: 'transparent', fontSize: 26 }} underlineColor="transparent" />
      <TextInput mode="outlined" dense label="Pasta" value={folder} onChangeText={(v) => { setFolder(v); schedule(); }} />
      {folders.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{folders.map((f) => <Chip key={f} compact onPress={() => { setFolder(f); schedule(); }}>{f}</Chip>)}</ScrollView>}
      {sugg.length > 0 && <ScrollView horizontal keyboardShouldPersistTaps="always" contentContainerStyle={{ gap: 8 }}>{sugg.map((p) => <Chip key={p.id} icon="link-variant" onPress={() => insert(p.title)}>{p.title}</Chip>)}</ScrollView>}
      <TextInput mode="flat" multiline value={body} onChangeText={(v) => { setBody(v); schedule(); }} onSelectionChange={(e) => setCaret(e.nativeEvent.selection.end)} onBlur={flush}
        placeholder="Escreva… use [[links]], #tags, **negrito**, > citação" style={{ backgroundColor: 'transparent', minHeight: 300, fontSize: 16 }} underlineColor="transparent" />
    </View>
  );
}

/** Wiki: visão geral com busca, filtros e tags; ao abrir uma página mostra só a página (sem abas nem explorador). */
export function WikiWorkspace({ scope, canWrite = true }: { scope: WikiScope; canWrite?: boolean }) {
  const { c } = useM3();
  const sk = scopeKey(scope);
  const { list, mode, reviewer, canEditPage, canCreate } = useWiki(scope, canWrite);
  const { savePage, deletePage, reviewPage } = useApp.getState();
  const users = useApp((s) => s.users);
  const { active, mode: viewMode, open, close, setMode } = useWikiUi();
  const [q, setQ] = useState(''), [folder, setFolder] = useState<string | null>(null), [tags, setTags] = useState<string[]>([]), [pendingOnly, setPendingOnly] = useState(false), [sort, setSort] = useState<'recent' | 'title'>('recent');
  const [menu, setMenu] = useState(false), [moving, setMoving] = useState<string | null>(null), [details, setDetails] = useState(false);
  const page = list.find((p) => p.id === active[sk]) ?? null;
  const published = useMemo(() => list.filter((p) => p.status === 'published'), [list]);
  const folders = useMemo(() => [...new Set(list.map((p) => p.folder?.trim()).filter(Boolean) as string[])].sort(), [list]);
  const tagCount = useMemo(() => { const m = new Map<string, number>(); for (const p of list) for (const t of extractTags(p.body)) m.set(t, (m.get(t) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); }, [list]);
  const pending = list.filter((p) => p.status !== 'published').length;
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return list.filter((p) => (!n || p.title.toLowerCase().includes(n) || p.body.toLowerCase().includes(n)) && (folder === null || (folder === '' ? !p.folder : p.folder === folder)) && tags.every((t) => extractTags(p.body).includes(t)) && (!pendingOnly || p.status !== 'published'))
      .sort((a, b) => (sort === 'title' ? a.title.localeCompare(b.title, 'pt-BR') : b.updatedAt - a.updatedAt));
  }, [list, q, folder, tags, pendingOnly, sort]);
  const newNote = (title = 'Sem título') => { const id = savePage({ scope, title, body: '', folder: folder || undefined }); open(sk, id, 'edit'); };

  if (page) {
    const editable = canEditPage(page), editing = editable && viewMode[page.id] === 'edit';
    const back = backlinks(published, page), out = unresolvedLinks(published, page), tg = extractTags(page.body), heads = outline(page.body);
    return (
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Button icon="arrow-left" onPress={() => close(sk, page.id)}>Todas as páginas</Button>
          <View style={{ flex: 1 }} />
          {editable && <IconButton icon={editing ? 'book-open-variant' : 'pencil-outline'} accessibilityLabel={editing ? 'modo leitura' : 'modo edição'} onPress={() => setMode(page.id, editing ? 'read' : 'edit')} />}
          {editable && <Menu visible={menu} onDismiss={() => setMenu(false)} anchor={<IconButton icon="dots-vertical" accessibilityLabel="mais ações" onPress={() => setMenu(true)} />}>
            <Menu.Item title="Mover para pasta…" onPress={() => { setMenu(false); setMoving(page.folder ?? ''); }} />
            <Menu.Item title="Excluir" onPress={() => { setMenu(false); close(sk, page.id); deletePage(page.id); }} />
          </Menu>}
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          {page.status !== 'published' && (
            <Banner visible icon="clock-outline" actions={reviewer && page.status === 'pending' ? [{ label: 'Aprovar', onPress: () => reviewPage(page.id, true) }, { label: 'Rejeitar', onPress: () => reviewPage(page.id, false) }] : []}>
              {page.status === 'pending' ? `Aguardando aprovação do mestre · ${userName(users, page.authorId)}` : 'Artigo rejeitado'}
            </Banner>
          )}
          {editing ? <Editor key={page.id} page={page} scope={scope} folders={folders} pages={published} /> : (
            <View style={{ gap: 12 }}>
              {!!page.folder && <Text variant="labelMedium" style={{ opacity: 0.7 }}>{page.folder} /</Text>}
              <Text variant="headlineMedium">{page.title || 'Sem título'}</Text>
              {page.body.trim() ? <WikiView body={page.body} pages={published} onOpen={(id) => open(sk, id)} onCreate={canCreate ? newNote : undefined} /> : <Text style={{ opacity: 0.7 }}>Página vazia.{editable ? ' Toque no lápis para escrever.' : ''}</Text>}
            </View>
          )}
          <View>
            <Button onPress={() => setDetails((d) => !d)} icon={details ? 'chevron-up' : 'chevron-down'}>Detalhes · {back.length} links recebidos · {tg.length} tags</Button>
            {details && (
              <Surface elevation={1} style={{ borderRadius: 16, padding: 16, gap: 10 }}>
                <Text variant="titleSmall">Links recebidos</Text>{back.length ? back.map((p) => <Text key={p.id} onPress={() => open(sk, p.id)} style={{ color: c.primary }}>{p.title}</Text>) : <Text style={{ opacity: 0.7 }}>Nenhuma página linka para cá.</Text>}
                {out.length > 0 && <><Text variant="titleSmall">Links sem página</Text>{out.map((t) => <Text key={t} onPress={() => newNote(t)} style={{ textDecorationLine: 'underline' }}>{t}</Text>)}</>}
                <Text variant="titleSmall">Tags</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tg.length ? tg.map((t) => <Chip key={t} compact>#{t}</Chip>) : <Text style={{ opacity: 0.7 }}>Sem tags.</Text>}</View>
                <Text variant="titleSmall">Estrutura</Text>{heads.length ? heads.map((h, i) => <Text key={i} style={{ paddingLeft: (h.level - 1) * 12 }}>{h.text}</Text>) : <Text style={{ opacity: 0.7 }}>Sem títulos.</Text>}
                <Text variant="bodySmall" style={{ opacity: 0.7 }}>{userName(users, page.authorId)} · {new Date(page.updatedAt).toLocaleString('pt-BR')}</Text>
              </Surface>
            )}
          </View>
        </ScrollView>
        <FormDialog visible={moving !== null} title="Mover para pasta" submitLabel="Mover" onDismiss={() => setMoving(null)} onSubmit={() => { savePage({ id: page.id, scope, title: page.title, body: page.body, folder: (moving ?? '').trim() }); setMoving(null); }}>
          <TextInput mode="outlined" label="Pasta" value={moving ?? ''} onChangeText={setMoving} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{folders.map((f) => <Chip key={f} compact onPress={() => setMoving(f)}>{f}</Chip>)}</View>
        </FormDialog>
      </View>
    );
  }

  const filtering = q || folder !== null || tags.length > 0 || pendingOnly;
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 96 }} keyboardShouldPersistTaps="handled">
        <Searchbar placeholder="Buscar em títulos, textos e tags" value={q} onChangeText={setQ} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip icon="folder-outline" selected={folder === null} showSelectedCheck={false} onPress={() => setFolder(null)}>Todas</Chip>
          {folders.map((f) => <Chip key={f} selected={folder === f} showSelectedCheck={false} onPress={() => setFolder(folder === f ? null : f)}>{f}</Chip>)}
          {folders.length > 0 && <Chip selected={folder === ''} showSelectedCheck={false} onPress={() => setFolder(folder === '' ? null : '')}>Sem pasta</Chip>}
          {pending > 0 && <Chip icon="clock-outline" selected={pendingOnly} showSelectedCheck={false} onPress={() => setPendingOnly((v) => !v)}>{pending} pendentes</Chip>}
          <Chip icon="sort" onPress={() => setSort((s) => (s === 'recent' ? 'title' : 'recent'))}>{sort === 'recent' ? 'Recentes' : 'A–Z'}</Chip>
        </ScrollView>
        {tagCount.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{tagCount.map(([t, n]) => <Chip key={t} compact selected={tags.includes(t)} showSelectedCheck={false} onPress={() => setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]))}>#{t} · {n}</Chip>)}</ScrollView>}
        {filtering && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text variant="bodySmall" style={{ opacity: 0.7 }}>{shown.length} de {list.length} páginas</Text><Button compact onPress={() => { setQ(''); setFolder(null); setTags([]); setPendingOnly(false); }}>Limpar filtros</Button></View>}
        {list.length === 0 ? <EmptyState title="Esta wiki ainda está vazia" body={canCreate ? 'Crie a primeira página.' : 'Quando alguém publicar, aparece aqui.'} />
          : shown.length === 0 ? <EmptyState title="Nada encontrado" body="Tente outra busca ou limpe os filtros." />
          : shown.map((p) => (
            <Surface key={p.id} elevation={1} style={{ borderRadius: 16 }}>
              <Button mode="text" contentStyle={{ height: undefined, paddingVertical: 12, justifyContent: 'flex-start', alignItems: 'flex-start' }} style={{ borderRadius: 16 }} onPress={() => open(sk, p.id)}>
                <View style={{ gap: 4, alignItems: 'flex-start' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text variant="titleSmall">{p.title || 'Sem título'}</Text>{p.status !== 'published' && <Chip compact icon="clock-outline">{p.status === 'pending' ? 'Pendente' : 'Rejeitada'}</Chip>}</View>
                  {!!p.folder && <Text variant="labelSmall" style={{ opacity: 0.7 }}>📁 {p.folder}</Text>}
                  <Text variant="bodySmall" numberOfLines={2} style={{ opacity: 0.8 }}>{snippet(p.body) || 'Página vazia'}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><UserAvatar id={p.authorId} size={18} /><Text variant="labelSmall" style={{ opacity: 0.7 }}>{userName(users, p.authorId)} · {new Date(p.updatedAt).toLocaleDateString('pt-BR')}</Text></View>
                </View>
              </Button>
            </Surface>
          ))}
      </ScrollView>
      {canCreate && <Button mode="contained" icon="plus" onPress={() => newNote()} style={{ position: 'absolute', right: 16, bottom: 16 }}>{mode === 'propose' ? 'Propor página' : 'Nova página'}</Button>}
    </View>
  );
}
