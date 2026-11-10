import { beforeEach, describe, expect, it } from 'vitest';
import { useApp, visiblePages, myInvites } from './app-store';
import { addItem, moveItem, normTemplate } from './sheet';
import { htmlToTemplate, templateToHtml } from './html';
import { parseWiki } from './wiki';
import { systems } from './seed';
import { charactersInChannel } from './channels';
import { characterSheets } from './sheet';

beforeEach(() => useApp.getState().resetDemo());

describe('mesas', () => {
  it('cria mesa como mestre e entra por código', () => {
    const id = useApp.getState().createTable({ name: 'X', description: '', systemId: null });
    const t = useApp.getState().tables.find((t) => t.id === id)!;
    expect(t.gmId).toBe('u1');
    useApp.getState().switchUser('u4');
    expect(useApp.getState().joinByCode(t.inviteCode.toLowerCase())).toBe(id);
    expect(useApp.getState().tables.find((x) => x.id === id)!.members).toHaveLength(2);
  });
  it('convite pendente e aceite', () => {
    expect(myInvites(useApp.getState()).map((t) => t.id)).toEqual(['t-3']);
    useApp.getState().respondInvite('t-3', true);
    expect(myInvites(useApp.getState())).toHaveLength(0);
  });
});

describe('wiki', () => {
  it('artigo de jogador fica pendente até o mestre aprovar', () => {
    useApp.getState().switchUser('u3');
    const id = useApp.getState().savePage({ scope: { kind: 'table', id: 't-1' }, title: 'Novo', body: 'x' });
    expect(useApp.getState().pages.find((p) => p.id === id)!.status).toBe('pending');
    useApp.getState().switchUser('u4');
    expect(visiblePages(useApp.getState().pages, { kind: 'table', id: 't-1' }, 'u4', false).some((p) => p.id === id)).toBe(false);
    useApp.getState().switchUser('u1');
    useApp.getState().reviewPage(id, true);
    expect(visiblePages(useApp.getState().pages, { kind: 'table', id: 't-1' }, 'u4', false).some((p) => p.id === id)).toBe(true);
  });
  it('parseia links', () => {
    const b = parseWiki('# T\nVeja [[A|outro]] aqui');
    expect((b[1] as { inline: unknown[] }).inline[1]).toEqual({ t: 'link', title: 'A', label: 'outro' });
  });
});

describe('ficha', () => {
  it('faz round-trip visual ↔ HTML', () => {
    const t = systems[0].template;
    const r = htmlToTemplate(templateToHtml(t));
    expect(r.errors).toEqual([]);
    const strip = (x: typeof t) => x.blocks.map(({ id, ...rest }) => rest);
    expect(strip(r.template)).toEqual(strip(t));
  });
  it('reporta erros', () => {
    const r = htmlToTemplate('<field label="x"/><field key="a"/><field key="a"/><div>oi</div>');
    expect(r.errors.length).toBe(2);                                          // sem key + chave duplicada
    expect(r.template.blocks.map((b) => b.kind)).toEqual(['field', 'html']);  // o <div> vira um bloco de HTML livre
  });
  it('posiciona itens sem x/y em fluxo', () => {
    const r = htmlToTemplate('<field key="a" /><field key="b" x="0" y="0" w="3" h="2" />');
    expect(r.template.blocks.find((b) => b.kind === 'field' && b.key === 'a')!.y).toBeGreaterThanOrEqual(2);
  });
});

describe('bento (posição livre em px)', () => {
  const base = () => systems[0].template.blocks;
  it('as fichas do seed já saem em px e itens não se empurram', () => {
    const items = base();
    expect(items.every((i) => i.floating)).toBe(true);
    const a = items.find((i) => i.kind === 'field' && i.key === 'des')!;
    const b = items.find((i) => i.kind === 'field' && i.key === 'for')!;
    const before = items.find((i) => i.id === b.id)!;
    const out = moveItem(items, a.id, { x: b.x, y: b.y });
    expect(out.find((i) => i.id === b.id)).toEqual(before);                       // o vizinho não se mexe
    expect(moveItem(items, a.id, { x: -50 }).find((i) => i.id === a.id)!.x).toBe(0);
  });
  it('snap: arredonda para múltiplos do passo, só quando ligado', () => {
    const items = base(); const a = items[0];
    const s = moveItem(items, a.id, { x: 37, y: 61, w: 203, h: 50 }, { snap: 16 }).find((i) => i.id === a.id)!;
    expect([s.x, s.y, s.w, s.h]).toEqual([32, 64, 208, 48]);
    const f = moveItem(items, a.id, { x: 37, y: 61 }).find((i) => i.id === a.id)!;
    expect([f.x, f.y]).toEqual([37, 61]);
  });
  it('addItem entra abaixo do conteúdo, ou em cascata na folha de página', () => {
    const items = base(); const bottom = Math.max(...items.map((i) => i.y + i.h));
    const n = addItem(items, { kind: 'field', key: 'x', label: 'X', type: 'number' }).at(-1)!;
    expect(n.floating).toBe(true); expect(n.y).toBeGreaterThanOrEqual(bottom);
    const c = addItem(items, { kind: 'field', key: 'y', label: 'Y', type: 'number' }, { cascade: true }).at(-1)!;
    expect(c.y).toBeLessThan(bottom);
  });
  it('migra ficha antiga em células para px (inclusive filhos de grupo) e é idempotente', () => {
    const old = { blocks: [
      { id: 'a', kind: 'field', key: 'a', label: 'A', type: 'number', x: 3, y: 1, w: 3, h: 2 },
      { id: 'g', kind: 'group', x: 0, y: 3, w: 6, h: 3, cols: 4, children: [{ id: 'c', kind: 'field', key: 'c', label: 'C', type: 'number', x: 2, y: 0, w: 2, h: 1 }] },
    ] } as unknown as import('./types').SheetTemplate;
    const n = normTemplate(old); const a = n.blocks[0], g = n.blocks[1] as { w: number; children: { x: number; w: number; floating?: boolean }[] };
    expect(a).toMatchObject({ floating: true, x: 240, y: 56, w: 232, h: 104 });
    expect(g.children[0].floating).toBe(true); expect(g.children[0].x).toBeGreaterThan(0); expect(g.children[0].x + g.children[0].w).toBeLessThanOrEqual(g.w + 1);
    expect(normTemplate(n)).toBe(n);
  });
});

describe('outbox', () => {
  it('registra mutações e mensagens ficam não sincronizadas', () => {
    useApp.getState().sendMessage('table:t-1', 'oi');
    expect(useApp.getState().outbox.length).toBe(1);
    expect(useApp.getState().messages.at(-1)!.synced).toBe(false);
  });
});

import { can, ROLE_OBS } from './permissions';
import { useMapStore } from './map-store';

describe('cargos e permissões', () => {
  const t = (id = 't-1') => useApp.getState().tables.find((x) => x.id === id)!;
  it('dono pode tudo; cargos somam permissões', () => {
    expect(can(t(), 'u1', 'table.manage')).toBe(true);
    expect(can(t(), 'u2', 'wiki.review')).toBe(true);      // co-mestre
    expect(can(t(), 'u2', 'table.manage')).toBe(false);
    expect(can(t(), 'u3', 'wiki.edit')).toBe(false);       // jogador
    expect(can(t(), 'u3', 'wiki.propose')).toBe(true);
    expect(can(t(), 'u4', 'wiki.propose')).toBe(false);    // observador
    expect(can(t(), 'ux', 'chat.send')).toBe(false);       // não-membro
  });
  it('observador não consegue propor artigo; co-mestre publica direto', () => {
    useApp.getState().switchUser('u4');
    const before = useApp.getState().pages.length;
    useApp.getState().savePage({ scope: { kind: 'table', id: 't-1' }, title: 'x', body: 'y' });
    expect(useApp.getState().pages.length).toBe(before);
    useApp.getState().switchUser('u2');
    const id = useApp.getState().savePage({ scope: { kind: 'table', id: 't-1' }, title: 'ok', body: 'y' });
    expect(useApp.getState().pages.find((p) => p.id === id)!.status).toBe('published');
  });
  it('gerencia cargos: criar, atribuir, excluir (membro volta a Jogador) e mestre é imutável', () => {
    const { createRole, updateRole, setMemberRoles, deleteRole, moveRole } = useApp.getState();
    const rid = createRole('t-1', 'Cartógrafo');
    updateRole('t-1', rid, { permissions: ['map.edit'] });
    setMemberRoles('t-1', 'u3', [rid]);
    expect(can(t(), 'u3', 'map.edit')).toBe(true);
    deleteRole('t-1', rid);
    expect(t().members.find((m) => m.userId === 'u3')!.roleIds).toEqual(['r-player']);
    deleteRole('t-1', 'r-gm'); expect(t().roles.some((r) => r.id === 'r-gm')).toBe(true);
    moveRole('t-1', 'r-co', -1); expect(t().roles[0].id).toBe('r-gm');
    setMemberRoles('t-1', 'u1', [ROLE_OBS]); expect(can(t(), 'u1', 'table.manage')).toBe(true);
  });
});

describe('recursos e mapa', () => {
  it('sistema tem presets e a barra coloca token/prop com imagem', () => {
    const sys = useApp.getState().systems.find((s) => s.id === 'sys-d20')!;
    expect(sys.assets.length).toBeGreaterThan(5);
    const tok = sys.assets.find((a) => a.kind === 'token')!, prop = sys.assets.find((a) => a.kind === 'prop')!;
    useMapStore.getState().clear('t-1');
    useMapStore.getState().place('t-1', tok, { x: 100, y: 100 });
    useMapStore.getState().place('t-1', prop, { x: 200, y: 200 });
    const m = useMapStore.getState().maps['t-1'];
    expect(m.tokens[0].uri).toBe(tok.uri);
    expect(m.images).toHaveLength(1);
  });
  it('colocar sai do modo de adicionar e seleciona; duplicar copia deslocado e seleciona a cópia', () => {
    const sys = useApp.getState().systems.find((s) => s.id === 'sys-d20')!;
    const tok = sys.assets.find((a) => a.kind === 'token')!, prop = sys.assets.find((a) => a.kind === 'prop')!;
    const ms = useMapStore.getState(); ms.clear('t-1'); ms.arm(tok);
    expect(useMapStore.getState().tool).toBe('tokens');
    useMapStore.getState().tap('t-1', { x: 50, y: 60 });
    let st = useMapStore.getState(); const tid = st.maps['t-1'].tokens[0].id;
    expect(st.armed).toBeNull(); expect(st.tool).toBe('select'); expect(st.selected).toEqual({ kind: 'token', id: tid });
    const copy = st.duplicate('t-1', { kind: 'token', id: tid })!;
    st = useMapStore.getState(); const c = st.maps['t-1'].tokens.find((x) => x.id === copy)!;
    expect(st.maps['t-1'].tokens).toHaveLength(2); expect(c.x).toBe(50 + 48 + 6); expect(c.label).toBe(`${tok.name} 2`); expect(st.selected).toEqual({ kind: 'token', id: copy });
    st.place('t-1', tok, { x: 300, y: 60 }); expect(useMapStore.getState().maps['t-1'].tokens.at(-1)!.label).toBe(`${tok.name} 3`);
    const pid = st.place('t-1', prop, { x: 200, y: 200 });
    expect(useMapStore.getState().selected).toEqual({ kind: 'image', id: pid });
    st.addStroke('t-1', { points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], color: '#000', width: 3 });
    const sid = useMapStore.getState().maps['t-1'].strokes[0].id; const sc = useMapStore.getState().duplicate('t-1', { kind: 'stroke', id: sid })!;
    expect(useMapStore.getState().maps['t-1'].strokes.find((x) => x.id === sc)!.points[0]).toEqual({ x: 24, y: 24 });
    expect(useMapStore.getState().duplicate('t-1', { kind: 'wall', id: 'nope' })).toBeNull();
  });
  it('addAsset/removeAsset em mesa e sistema', () => {
    const { addAsset, removeAsset } = useApp.getState();
    const id = addAsset({ kind: 'table', id: 't-1' }, { name: 'Mapa', kind: 'image', uri: 'data:x', w: 10, h: 10 });
    expect(useApp.getState().tables[0].assets.some((a) => a.id === id)).toBe(true);
    removeAsset({ kind: 'table', id: 't-1' }, id);
    expect(useApp.getState().tables[0].assets).toHaveLength(0);
  });
});

import { backlinks, buildTree, extractTags, outline, parseInline } from './wiki';
import { setStyle } from './sheet';
import { hitTest, nextTokenLabel, normMap } from './map-store';

describe('wiki estilo Obsidian', () => {
  it('tags, negrito, itálico, código e backlinks', () => {
    expect(parseInline('um **forte** e *leve* com `x` #regras').map((i) => i.t)).toEqual(['text', 'b', 'text', 'i', 'text', 'code', 'text', 'tag']);
    expect(extractTags('# Título\nlinha #npc e #lugar/norte')).toEqual(['npc', 'lugar/norte']);
    const pages = useApp.getState().pages;
    const world = pages.find((p) => p.id === 'w-t1-world')!;
    expect(backlinks(pages, pages.find((p) => p.id === 'w-t1-fac')!).map((p) => p.id)).toEqual(['w-t1-world']);
    expect(outline(world.body)).toEqual([{ level: 1, text: 'O Mundo de Eldoria' }]);
  });
  it('árvore agrupa por pasta', () => {
    const tree = buildTree(useApp.getState().pages.filter((p) => p.scope.id === 't-1'));
    expect(tree.folders.some((f) => f.name === 'Mundo')).toBe(true);
  });
});

describe('estilo da ficha', () => {
  it('setStyle mescla e remove; HTML preserva estilo, forma, imagem e folha', () => {
    const base = systems[0].template;
    const id = base.blocks.find((b) => b.kind === 'field')!.id;
    let items = setStyle(base.blocks, id, { rotate: 5, radius: 20, bg: 'm3:primaryContainer', border: 2, borderColor: '#ff0000', borderStyle: 'dashed', opacity: 0.8, shadow: 2 });
    items = addItem(items, { kind: 'shape', shape: 'ellipse' });
    items = addItem(items, { kind: 'image', uri: 'data:x', fit: 'contain' });
    const tpl = { blocks: items, style: { background: '#fff8e1', radius: 16, padding: 12 } };
    const assets = {}; const back = htmlToTemplate(templateToHtml(tpl, { assets }), { assets });
    expect(back.errors).toEqual([]);
    const f = back.template.blocks.find((b) => b.kind === 'field')!;
    expect(f.style).toMatchObject({ rotate: 5, radius: 20, bg: 'm3:primaryContainer', border: 2, borderStyle: 'dashed', opacity: 0.8, shadow: 2 });
    expect(back.template.blocks.some((b) => b.kind === 'shape' && b.shape === 'ellipse')).toBe(true);
    expect(back.template.style).toEqual({ background: '#fff8e1', radius: 16, padding: 12 });
    expect(setStyle(items, id, { rotate: undefined, radius: undefined, bg: undefined, border: undefined, borderColor: undefined, borderStyle: undefined, opacity: undefined, shadow: undefined }).find((b) => b.id === id)!.style).toBeUndefined();
  });
});

describe('mapa: arrastar, desenhar e fundo', () => {
  it('numera tokens repetidos', () => {
    expect(nextTokenLabel([], 'Goblin')).toBe('Goblin');
    expect(nextTokenLabel([{ label: 'Goblin' }], 'Goblin')).toBe('Goblin 2');
    expect(nextTokenLabel([{ label: 'Goblin' }, { label: 'Goblin 3' }, { label: 'Orc' }], 'Goblin 3')).toBe('Goblin 4');
    expect(nextTokenLabel([{ label: 'Dragão (ancião)' }], 'Dragão (ancião)')).toBe('Dragão (ancião) 2');
  });
  const m = () => useMapStore.getState();
  it('move token/imagem, gira, traz para frente e remove', () => {
    m().clear('tx'); m().setTool('tokens'); m().tap('tx', { x: 50, y: 50 });
    m().addImage('tx', { uri: 'u', w: 100, h: 100 });
    const map = () => normMap(m().maps['tx']);
    const tok = map().tokens[0], img = map().images[0];
    m().updateItem('tx', { kind: 'token', id: tok.id }, { x: 200, y: 120 });
    m().updateItem('tx', { kind: 'image', id: img.id }, { rotation: 45, w: 150 });
    expect(map().tokens[0]).toMatchObject({ x: 200, y: 120 });
    expect(map().images[0]).toMatchObject({ rotation: 45, w: 150 });
    expect(hitTest(map(), { x: 202, y: 118 })).toEqual({ kind: 'token', id: tok.id });
    m().raise('tx', { kind: 'image', id: img.id });
    m().removeItem('tx', { kind: 'token', id: tok.id });
    expect(map().tokens).toHaveLength(0);
  });
  it('desenho livre, borracha e fundo', () => {
    m().clear('ty');
    m().addStroke('ty', { points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], color: '#000', width: 4 });
    const s = normMap(m().maps['ty']).strokes[0];
    expect(hitTest(normMap(m().maps['ty']), { x: 50, y: 2 })).toEqual({ kind: 'stroke', id: s.id });
    m().setBg('ty', { color: '#222', grid: 'lines', size: 40 });
    m().setTool('erase'); m().tap('ty', { x: 50, y: 1 }, 24, { canEdit: false });
    expect(normMap(m().maps['ty']).strokes).toHaveLength(1);   // sem permissão de edição não apaga desenho
    m().tap('ty', { x: 50, y: 1 }, 24, { canEdit: true });
    expect(normMap(m().maps['ty']).strokes).toHaveLength(0);
    m().clear('ty');
    expect(normMap(m().maps['ty']).bg).toMatchObject({ color: '#222', grid: 'lines', size: 40 }); // limpar mantém o fundo
  });
});

import { channelCan, chatConvId, defaultChannels, groupedChannels, moveCategoryBy, moveChannelBy, placeChannel, resolveChannel, channelKey, wikiScopeOf } from './channels';
import { dueReminders, occurrences, toIcs, audienceMembers, rsvpCounts } from './calendar';
import { sha256, hashPassword } from './hash';

describe('canais e categorias', () => {
  const tb = (id = 't-1') => useApp.getState().tables.find((x) => x.id === id)!;
  it('cada mesa tem canais padrão e a de exemplo tem um segundo grupo em paralelo', () => {
    expect(defaultChannels().channels.map((c) => c.kind)).toEqual(['session', 'voice', 'calendar', 'chat', 'wiki', 'notes', 'characters', 'npcs']);
    expect(tb().channels.filter((c) => c.kind === 'session')).toHaveLength(2);
    expect(resolveChannel(tb(), 'wiki')!.id).toBe('c-wiki');
    expect(chatConvId('t-1', tb().channels.find((c) => c.id === 'c-g1')!)).toBe('g-1');
    expect(channelKey('t-1', 'c-b-session')).toBe('t-1/c-b-session');
    expect(wikiScopeOf('t-1', tb().channels.find((c) => c.kind === 'wiki')!)).toEqual({ kind: 'table', id: 't-1' });
  });
  it('cria, renomeia, reordena e exclui; só quem tem channels.manage', () => {
    const s = () => useApp.getState();
    const cat = s().addCategory('t-1', 'Grupo C');
    const ch = s().addChannel({ tableId: 't-1', categoryId: cat, kind: 'wiki', name: 'Wiki do grupo C' });
    expect(tb().channels.at(-1)!.id).toBe(ch);
    s().updateChannel('t-1', ch, { name: 'Wiki C', hidden: true, access: { view: ['r-gm'] } });
    expect(tb().channels.find((c) => c.id === ch)).toMatchObject({ name: 'Wiki C', hidden: true });
    s().moveCategory('t-1', cat, -1); expect(tb().categories.at(-2)!.id).toBe(cat);
    s().deleteCategory('t-1', cat); expect(tb().channels.find((c) => c.id === ch)!.categoryId).not.toBe(cat);
    s().switchUser('u3');                                   // jogador não gerencia
    const before = tb().channels.length; s().addChannel({ tableId: 't-1', categoryId: 'cat-chat', kind: 'chat', name: 'x' });
    expect(tb().channels).toHaveLength(before);
  });
  it('acesso por canal: lista de cargos restringe ver e escrever; oculto só aparece para quem gerencia', () => {
    const s = () => useApp.getState();
    const chat = tb().channels.find((c) => c.id === 'c-chat')!;
    s().updateChannel('t-1', 'c-chat', { access: { view: ['r-co'], write: ['r-co'] } });
    const c2 = tb().channels.find((c) => c.id === 'c-chat')!;
    expect(channelCan(tb(), 'u1', c2, 'view')).toBe(true);   // dono
    expect(channelCan(tb(), 'u2', c2, 'write')).toBe(true);  // co-mestre
    expect(channelCan(tb(), 'u3', c2, 'view')).toBe(false);  // jogador
    expect(groupedChannels(tb(), 'u3').flatMap((g) => g.channels).some((c) => c.id === 'c-chat')).toBe(false);
    s().updateChannel('t-1', 'c-npcs', { hidden: true });
    expect(groupedChannels(tb(), 'u2').flatMap((g) => g.channels).some((c) => c.id === 'c-npcs')).toBe(true);
    expect(chat.id).toBe('c-chat');
  });
  it('funções puras de ordem', () => {
    const d = defaultChannels();
    expect(moveCategoryBy(d.categories, 'cat-chat', -1)[0].id).toBe('cat-chat');
    const up = moveChannelBy(d.categories, d.channels, 'c-chat', -1);   // 1º da categoria → vai para o fim da anterior
    expect(up.find((c) => c.id === 'c-chat')!.categoryId).toBe('cat-session');
    const placed = placeChannel(d.channels, 'c-npcs', 'cat-session', 0);
    expect(placed.filter((c) => c.categoryId === 'cat-session')[0].id).toBe('c-npcs');
  });
});

describe('calendário', () => {
  const ev = () => useApp.getState().events.find((e) => e.id === 'e-1')!;
  it('recorrência semanal e mensal, até e fim', () => {
    const e = ev(); const week = 7 * 86400000;
    expect(occurrences(e, e.start, e.start + 3 * week + 1)).toHaveLength(4);
    expect(occurrences({ ...e, recurrence: { freq: 'weekly', until: e.start + week } }, e.start, e.start + 10 * week)).toHaveLength(2);
    expect(occurrences({ ...e, recurrence: { freq: 'monthly' }, start: new Date(2026, 0, 31, 20).getTime() }, new Date(2026, 0, 1).getTime(), new Date(2026, 3, 1).getTime()).map((s) => new Date(s).getDate())).toEqual([31, 28, 31]);
  });
  it('convidados por grupo, RSVP por ocorrência e lembrete', () => {
    const t = useApp.getState().tables[0], e2 = useApp.getState().events.find((x) => x.id === 'e-2')!;
    expect(audienceMembers(t, e2).sort()).toEqual(['u1', 'u3']);
    const occ = ev().start; useApp.getState().switchUser('u3');
    useApp.getState().setRsvp('e-1', occ, 'yes');
    expect(rsvpCounts(ev(), occ, t)).toMatchObject({ yes: 1, pending: 3 });
    useApp.getState().setRsvp('e-1', occ, null); expect(rsvpCounts(ev(), occ, t).yes).toBe(0);
    expect(dueReminders([ev()], [t], 'u3', occ - 30 * 60000)[0]).toMatchObject({ occ, minutes: 30 });
    expect(dueReminders([ev()], [t], 'u3', occ - 3 * 3600000)).toHaveLength(0);
    expect(dueReminders([e2], [t], 'u2', e2.start - 60000)).toHaveLength(0);   // não convidada
  });
  it('só quem tem sessions.schedule agenda; .ics tem RRULE e alarme', () => {
    useApp.getState().switchUser('u3');
    const n = useApp.getState().events.length;
    useApp.getState().saveEvent({ tableId: 't-1', channelId: null, title: 'x', description: '', start: Date.now(), durationMin: 60, audience: { kind: 'all' }, reminderMin: null });
    expect(useApp.getState().events).toHaveLength(n);
    useApp.getState().switchUser('u2');
    useApp.getState().saveEvent({ tableId: 't-1', channelId: null, title: 'Co-mestre agenda', description: 'a, b; c', start: Date.now(), durationMin: 60, audience: { kind: 'roles', roleIds: ['r-player'] }, recurrence: { freq: 'biweekly' }, reminderMin: 15 });
    const ics = toIcs(useApp.getState().events, useApp.getState().tables);
    expect(ics).toContain('RRULE:FREQ=WEEKLY;INTERVAL=2'); expect(ics).toContain('TRIGGER:-PT15M'); expect(ics).toContain('a\\, b\; c'); expect(ics).toContain('BEGIN:VCALENDAR');
  });
});

describe('notas organizadas', () => {
  it('pastas, tags, fixar e ordem manual', () => {
    const s = () => useApp.getState();
    const id = s().saveNote({ tableId: null, title: 'Nova', body: 'x', folder: 'Ideias', tags: ['a', 'b'] });
    expect(s().notes.find((n) => n.id === id)).toMatchObject({ folder: 'Ideias', tags: ['a', 'b'] });
    s().togglePin(id); expect(s().notes.find((n) => n.id === id)!.pinned).toBe(true);
    s().reorderNotes([id, 'n-1']); expect(s().notes.find((n) => n.id === id)!.order).toBe(1); expect(s().notes.find((n) => n.id === 'n-1')!.order).toBe(2);
    s().saveNote({ id, tableId: null, title: 'Nova', body: 'x', folder: '' }); expect(s().notes.find((n) => n.id === id)!.folder).toBeUndefined();
  });
});

describe('conta', () => {
  it('sha256 correto e senha com sal', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(hashPassword('x', 'a')).not.toBe(hashPassword('x', 'b'));
  });
  it('perfil, e-mail, senha (fraca/errada/ok), criar e apagar conta, exportar', () => {
    const s = () => useApp.getState(); const me = () => s().users.find((u) => u.id === s().meId)!;
    s().updateProfile({ displayName: 'G', bio: 'oi', pronouns: 'ele' }); s().setEmail(' g@x.com ');
    expect(me()).toMatchObject({ displayName: 'G', email: 'g@x.com' });
    expect(s().setPassword(null, '123')).toBe('weak');
    expect(s().setPassword(null, 'senha-forte-1')).toBe('ok');
    expect(s().setPassword('errada', 'outra-senha-1')).toBe('wrong');
    expect(s().setPassword('senha-forte-1', 'outra-senha-1')).toBe('ok');
    const exp = s().exportMyData() as { profile: Record<string, unknown> };
    expect(exp.profile.credential).toBeUndefined();
    const id = s().createUser('Dani'); expect(s().meId).toBe(id);
    const tablesBefore = s().tables.length; s().createTable({ name: 'Da Dani', description: '', systemId: null });
    expect(s().tables).toHaveLength(tablesBefore + 1);
    expect(s().deleteAccount()).toBe(true);
    expect(s().users.some((u) => u.id === id)).toBe(false); expect(s().tables).toHaveLength(tablesBefore); expect(s().meId).not.toBe(id);
  });
});

describe('ficha: trava, padrão e texto editável', () => {
  it('valor padrão aplicado ao criar personagem; texto por personagem; HTML preserva locked/editable/default', () => {
    const s = () => useApp.getState();
    const sys = s().systems.find((x) => x.id === 'sys-d20')!;
    const f = sys.template.blocks.find((b) => b.kind === 'field' && b.key === 'hp')!;
    s().setTemplate(sys.id, { blocks: sys.template.blocks.map((b) => (b.id === f.id ? { ...b, default: 10, locked: true } as typeof b : b.kind === 'heading' ? { ...b, editable: true } as typeof b : b)) });
    s().switchUser('u1');
    const cid = s().createCharacter({ name: 'Teste', kind: 'pc', tableId: 't-1', systemId: null });
    expect(s().characters.find((c) => c.id === cid)!.values.hp).toBe(10);
    s().setCharacterText(cid, 'abc', 'Meu texto'); expect(s().characters.find((c) => c.id === cid)!.texts).toEqual({ abc: 'Meu texto' });
    const back = htmlToTemplate(templateToHtml(s().systems.find((x) => x.id === 'sys-d20')!.template));
    const hp = back.template.blocks.find((b) => b.kind === 'field' && b.key === 'hp')!;
    expect(hp).toMatchObject({ default: 10, locked: true });
    expect(back.template.blocks.some((b) => b.kind === 'heading' && b.editable)).toBe(true);
  });
});

import { normCode, resolveEmoji, splitEmoji, toneWav, uniqueCode, usableLibrary } from './library';

describe('biblioteca de emojis e sons', () => {
  const s = () => useApp.getState();
  const ctx = () => ({ systems: s().systems, tables: s().tables, users: s().users, characters: s().characters });
  const codes = (uid: string, tableId: string | null, kind: 'emoji' | 'sound') => usableLibrary(ctx(), tableId, uid, kind).map((u) => `${u.source}:${u.item.code}`).sort();
  it('atalhos e :códigos:', () => {
    expect(normCode('Ação Épica!')).toBe('acao_epica'); expect(uniqueCode([{ code: 'a' } as never], 'A')).toBe('a_2');
    expect(splitEmoji('oi :dado: e :x_1:!').map((t) => (t.t === 'emoji' ? `:${t.code}:` : t.v))).toEqual(['oi ', ':dado:', ' e ', ':x_1:', '!']);
    expect(toneWav(440, 100)).toMatch(/^data:audio\/wav;base64,UklGR/);
  });
  it('sistema + mesa + pessoal; ligado a personagem só vale na mesa do personagem', () => {
    // Gabriel (mestre) em t-1: sistema d20 + mesa + pessoais (cafe avulso; arco_aria só se Aria estiver nesta mesa — Aria é avulsa)
    expect(codes('u1', 't-1', 'emoji')).toEqual(expect.arrayContaining(['system:dado', 'system:espada', 'table:corvo', 'personal:cafe']));
    expect(codes('u1', 't-1', 'emoji')).not.toContain('personal:arco_aria');
    s().createCharacter({ name: 'Aria na mesa', kind: 'pc', tableId: 't-1', systemId: null });
    const charInTable = s().characters.at(-1)!.id;
    s().updateLibItem({ kind: 'user', id: 'u1' }, 'l-u1-arco', { characterId: charInTable });
    expect(codes('u1', 't-1', 'emoji')).toContain('personal:arco_aria');
    expect(codes('u1', 't-2', 'emoji')).not.toContain('personal:arco_aria');
    expect(codes('u1', null, 'emoji')).toEqual(['personal:cafe']);               // conversa direta: só avulsos
    expect(codes('u1', 't-1', 'sound')).toEqual(expect.arrayContaining(['system:acerto', 'table:gongo']));
  });
  it('permissões por cargo controlam o que cada um usa', () => {
    expect(codes('u3', 't-1', 'emoji')).toContain('table:corvo');                  // jogador
    expect(codes('u4', 't-1', 'emoji')).toEqual(expect.arrayContaining(['table:corvo']));   // observador: emoji.use
    expect(codes('u4', 't-1', 'sound')).toEqual([]);                                // observador não toca sons
    s().switchUser('u1');
    s().updateRole('t-1', 'r-player', { permissions: s().tables[0].roles.find((r) => r.id === 'r-player')!.permissions.filter((p) => p !== 'emoji.use' && p !== 'emoji.personal') });
    expect(codes('u3', 't-1', 'emoji')).toEqual([]);                                // sem uso nem pessoais
    expect(resolveEmoji(ctx(), 't-1', 'u1', 'cafe')?.source).toBe('personal');
    expect(resolveEmoji(ctx(), 't-1', 'u3', 'cafe')).toBeUndefined();
  });
  it('quem pode adicionar: autor do sistema, library.manage na mesa, o próprio usuário', () => {
    const add = (t: { kind: 'system' | 'table' | 'user'; id: string }) => s().addLibItem(t, { kind: 'emoji', name: 'Novo', uri: 'data:image/png;base64,AAAA' });
    s().switchUser('u3');
    expect(add({ kind: 'system', id: 'sys-d20' })).not.toBeNull();     // autor
    expect(add({ kind: 'system', id: 'sys-2d6' })).toBeNull();         // não é autor
    expect(add({ kind: 'table', id: 't-1' })).toBeNull();              // jogador sem library.manage
    expect(add({ kind: 'user', id: 'u3' })).not.toBeNull();
    expect(add({ kind: 'user', id: 'u1' })).toBeNull();
    s().switchUser('u2');
    const id = add({ kind: 'table', id: 't-1' }); expect(id).not.toBeNull();   // co-mestre
    s().removeLibItem({ kind: 'table', id: 't-1' }, id!); expect(s().tables[0].library.some((i) => i.id === id)).toBe(false);
    expect(s().systems.find((x) => x.id === 'sys-d20')!.library.filter((i) => i.name === 'Novo')[0].code).toBe('novo');
  });
  it('banner da mesa só com table.manage', () => {
    s().switchUser('u3'); s().updateTable('t-1', { banner: { color: '#112233' } }); expect(s().tables[0].banner).toBeUndefined();
    s().switchUser('u1'); s().updateTable('t-1', { banner: { color: '#112233' } }); expect(s().tables[0].banner).toEqual({ color: '#112233' });
  });
});

import { friendsOf, normHandle, uniqueHandle } from './app-store';
import { useMapStore as useMaps } from './map-store';

describe('amigos, mesas fixadas e mapas da biblioteca', () => {
  const s = () => useApp.getState();
  it('handles únicos e normalizados', () => {
    expect(normHandle('João Silva!')).toBe('joaosilva');
    expect(uniqueHandle([{ handle: 'ana' }, { handle: 'ana2' }], 'Ana')).toBe('ana3');
    s().switchUser('u1'); expect(s().setHandle('al')).toBe('invalid'); expect(s().setHandle('@Alice')).toBe('taken'); expect(s().setHandle('mestre_g')).toBe('ok');
    expect(s().users.find((u) => u.id === 'u1')!.handle).toBe('mestre_g');
  });
  it('pedido de amizade: enviar, aceitar, cruzar pedidos e remover', () => {
    s().switchUser('u1');
    expect(friendsOf(s().friendships, 'u1').friends).toEqual(['u2']);
    expect(friendsOf(s().friendships, 'u1').incoming.map((f) => f.from)).toEqual(['u3']);
    expect(s().sendFriendRequest('@nao_existe')).toBe('unknown'); expect(s().sendFriendRequest('gabriel')).toBe('self'); expect(s().sendFriendRequest('alice')).toBe('exists');
    expect(s().sendFriendRequest('carla')).toBe('exists');                       // já enviei
    const inc = friendsOf(s().friendships, 'u1').incoming[0]; s().respondFriend(inc.id, true);
    expect(friendsOf(s().friendships, 'u1').friends.sort()).toEqual(['u2', 'u3']);
    s().switchUser('u4'); expect(s().sendFriendRequest('@gabriel')).toBe('accepted');   // pedido cruzado vira amizade
    expect(friendsOf(s().friendships, 'u4').friends).toEqual(['u1']);
    s().removeFriend('u1'); expect(friendsOf(s().friendships, 'u4').friends).toEqual([]);
    s().switchUser('u2'); const id = s().createUser('Dani'); expect(s().sendFriendRequest('alice')).toBe('ok');
    s().switchUser('u2'); const reqs = friendsOf(s().friendships, 'u2').incoming; expect(reqs.some((f) => f.from === id)).toBe(true);
    s().respondFriend(reqs.find((f) => f.from === id)!.id, false); expect(friendsOf(s().friendships, 'u2').incoming.some((f) => f.from === id)).toBe(false);
  });
  it('fixar mesas na barra: automático ao criar/entrar; alternável', () => {
    s().switchUser('u1');
    const id = s().createTable({ name: 'Nova', description: '', systemId: null });
    expect(s().users.find((u) => u.id === 'u1')!.pinnedTables).toContain(id);
    s().togglePinTable(id); expect(s().users.find((u) => u.id === 'u1')!.pinnedTables).not.toContain(id);
    s().togglePinTable(id); expect(s().users.find((u) => u.id === 'u1')!.pinnedTables).toContain(id);
    s().switchUser('u4'); s().joinByCode(s().tables.find((t) => t.id === id)!.inviteCode);
    expect(s().users.find((u) => u.id === 'u4')!.pinnedTables).toContain(id);
  });
  it('biblioteca de mapas: salvar da sessão, importar em outra sessão, excluir', () => {
    s().switchUser('u1');
    useMaps.getState().clear('t-1/c-session'); useMaps.getState().setTool('draw');
    useMaps.getState().addStroke('t-1/c-session', { points: [{ x: 0, y: 0 }, { x: 9, y: 9 }], color: '#000', width: 3 });
    useMaps.getState().setBg('t-1/c-session', { color: '#123456' });
    const id = s().createLibraryMap('Taverna', 'sys-d20', 't-1/c-session');
    expect(s().savedMaps.find((m) => m.id === id)).toMatchObject({ name: 'Taverna', ownerId: 'u1' });
    s().importLibraryMap(id, 't-2/c-session');
    const m2 = useMaps.getState().maps['t-2/c-session']; expect(m2.strokes).toHaveLength(1); expect(m2.bg.color).toBe('#123456');
    useMaps.getState().addStroke('t-2/c-session', { points: [{ x: 1, y: 1 }], color: '#fff', width: 1 });   // não altera o original da biblioteca
    expect(useMaps.getState().maps[`lib/${id}`].strokes).toHaveLength(1);
    s().updateLibraryMap(id, { name: 'Taverna 2' }); expect(s().savedMaps.find((m) => m.id === id)!.name).toBe('Taverna 2');
    s().switchUser('u2'); s().deleteLibraryMap(id); expect(s().savedMaps.some((m) => m.id === id)).toBe(true);    // só o dono exclui
    s().switchUser('u1'); s().deleteLibraryMap(id); expect(s().savedMaps.some((m) => m.id === id)).toBe(false); expect(useMaps.getState().maps[`lib/${id}`]).toBeUndefined();
  });
});

describe('fichas avulsas, grupos e canais de personagens', () => {
  it('cria ficha avulsa a partir de um sistema e usa em personagem', () => {
    useApp.getState().resetDemo();
    const sys = useApp.getState().systems[0];
    const id = useApp.getState().createSheet('Minha ficha', sys.id);
    expect(useApp.getState().savedSheets.find((x) => x.ownerId === 'u1')!.template.blocks.length).toBe(sys.template.blocks.length);
    const c = useApp.getState().createCharacter({ name: 'X', kind: 'pc', tableId: null, systemId: null, sheetId: id });
    useApp.getState().deleteSheet(id);
    expect(useApp.getState().characters.find((x) => x.id === c)?.sheetId).toBeNull();
  });
  it('sai de um grupo e apaga quando fica vazio', () => {
    useApp.getState().resetDemo();
    const me = useApp.getState().meId;
    const id = useApp.getState().createGroup({ name: 'G', memberIds: ['u2'], tableId: null });
    expect(useApp.getState().leaveConversation(id)).toBe(true);
    expect(useApp.getState().conversations.find((c) => c.id === id)?.memberIds).toEqual(['u2']);
    expect(me).toBeTruthy();
  });
  it('separa personagens por canal', () => {
    useApp.getState().resetDemo();
    const t = useApp.getState().tables[0];
    const ch = t.channels.find((c) => c.kind === 'characters')!;
    const extra = { id: 'x', categoryId: ch.categoryId, kind: 'characters' as const, name: 'Party B' };
    const tbl = { ...t, channels: [...t.channels, extra] };
    const chars = [{ tableId: t.id, channelId: null }, { tableId: t.id, channelId: 'x' }];
    expect(charactersInChannel(chars, tbl, ch)).toHaveLength(1);
    expect(charactersInChannel(chars, tbl, extra)).toHaveLength(1);
  });
});

describe('várias fichas por sistema', () => {
  it('tipos substituem a principal e expansões se somam', () => {
    const s = useApp.getState();
    const sid = s.createSystem('Meu', ''); const sys = useApp.getState().systems.find((x) => x.id === sid)!;
    const t = s.addSystemSheet(sys.id, 'NPC', 'type', 'main');
    const e = s.addSystemSheet(sys.id, 'Grimório', 'expansion');
    const cur = () => useApp.getState().systems.find((x) => x.id === sys.id)!;
    const c = s.createCharacter({ name: 'Z', kind: 'pc', tableId: null, systemId: sys.id });
    const ch = () => useApp.getState().characters.find((x) => x.id === c)!;
    expect(characterSheets(cur(), ch()).map((x) => x.kind)).toEqual(['main']);
    useApp.getState().setCharacterVariant(c, t); useApp.getState().toggleCharacterExpansion(c, e);
    expect(characterSheets(cur(), ch()).map((x) => x.kind)).toEqual(['type', 'expansion']);
    useApp.getState().deleteSystemSheet(sys.id, e);
    expect(characterSheets(cur(), ch()).map((x) => x.kind)).toEqual(['type']);
  });
});

describe('marketplace de fichas e mapas', () => {
  it('lista itens publicados da comunidade, publica o seu e importa uma cópia', () => {
    const s = () => useApp.getState();
    s().switchUser('u1');
    expect(s().savedMaps.filter((m) => m.published).length).toBeGreaterThan(0);
    expect(s().savedSheets.filter((m) => m.published).length).toBeGreaterThan(0);
    const mapId = s().savedMaps.find((m) => m.published && m.ownerId !== 'u1')!.id;
    const copy = s().importPublishedMap(mapId)!;
    expect(s().savedMaps.find((m) => m.id === copy)).toMatchObject({ ownerId: 'u1' });
    expect(s().savedMaps.find((m) => m.id === copy)!.published).toBeFalsy();
    expect(useMaps.getState().maps[`lib/${copy}`]).toBeDefined();
    const shId = s().savedSheets.find((m) => m.published)!.id;
    const sc = s().importPublishedSheet(shId)!; expect(s().savedSheets.find((x) => x.id === sc)!.template.blocks.length).toBeGreaterThan(0);
    const mine = s().createSheet('Minha', null); expect(s().importPublishedSheet(mine)).toBeNull();   // rascunho não importa
    s().updateSheet(mine, { published: true, tags: ['x'] }); expect(s().importPublishedSheet(mine)).not.toBeNull();
  });
});

describe('ocultar canais e categorias, playlists', () => {
  const setup = () => {
    const s = () => useApp.getState();
    const id = s().createTable({ name: 'Y', description: '', systemId: null });
    s().switchUser('u4'); s().joinByCode(s().tables.find((t) => t.id === id)!.inviteCode); s().switchUser('u1');
    return { s, id };
  };
  it('oculta canal de uma pessoa ou de um cargo, e a categoria inteira', async () => {
    const { s, id } = setup(); const { canViewChannel, groupedChannels } = await import('./channels');
    const t0 = () => s().tables.find((t) => t.id === id)!;
    const ch0 = t0().channels.find((c) => c.kind === 'voice')!; const chn = () => t0().channels.find((c) => c.id === ch0.id)!; const ch = ch0;
    expect(canViewChannel(t0(), 'u4', chn())).toBe(true);
    s().updateChannel(id, ch.id, { hiddenFrom: { users: ['u4'] } });
    expect(canViewChannel(t0(), 'u4', chn())).toBe(false);
    expect(canViewChannel(t0(), 'u1', chn())).toBe(true);                       // o mestre sempre vê
    s().updateChannel(id, ch.id, { hiddenFrom: { roles: ['r-player'] } });
    expect(canViewChannel(t0(), 'u4', chn())).toBe(false);
    s().updateChannel(id, ch.id, { hiddenFrom: undefined });
    s().updateCategory(id, ch.categoryId, { hiddenFrom: { users: ['u4'] } });
    expect(canViewChannel(t0(), 'u4', chn())).toBe(false);
    expect(groupedChannels(t0(), 'u4').some((g) => g.category.id === ch.categoryId)).toBe(false);
    expect(groupedChannels(t0(), 'u1').some((g) => g.category.id === ch.categoryId)).toBe(true);
  });
  it('música: faixas avulsas, em várias playlists, reordenação e permissão', () => {
    const { s, id } = setup(); const T = () => s().tables.find((t) => t.id === id)!;
    const ch = s().addTrack(id, { name: 'Chuva', src: { kind: 'ambient', preset: 'rain' } })!;            // avulsa: sem playlist
    const vt = s().addTrack(id, { name: 'Vento', src: { kind: 'ambient', preset: 'wind' } })!;
    expect(T().tracks!.some((x) => x.id === ch)).toBe(true); expect(T().playlists!.every((p) => !p.trackIds.includes(ch))).toBe(true);
    const a = s().addPlaylist(id, 'Taverna', [ch, vt])!; const b = s().addPlaylist(id, 'Viagem', [ch])!;   // uma faixa em duas playlists
    const pl = (x: string) => T().playlists!.find((p) => p.id === x)!;
    expect(pl(a).trackIds).toEqual([ch, vt]); expect(pl(b).trackIds).toEqual([ch]);
    s().moveInPlaylist(id, a, vt, -1); expect(pl(a).trackIds).toEqual([vt, ch]);
    s().addToPlaylist(id, b, [ch, vt]); expect(pl(b).trackIds).toEqual([ch, vt]);                          // sem duplicar
    const before = T().playlists!.map((p) => p.id); s().movePlaylist(id, b, -1);
    const after = T().playlists!.map((p) => p.id); expect(after.indexOf(b)).toBe(before.indexOf(b) - 1);
    s().deletePlaylist(id, a); expect(T().tracks!.some((x) => x.id === ch)).toBe(true);                    // a faixa fica na biblioteca
    s().removeTrack(id, ch); expect(T().tracks!.some((x) => x.id === ch)).toBe(false); expect(pl(b).trackIds).toEqual([vt]);
    s().switchUser('u4');
    expect(s().addPlaylist(id, 'Hack')).toBeNull(); expect(s().addTrack(id, { name: 'x', src: { kind: 'ambient', preset: 'rain' } })).toBeNull();   // jogador não tem a permissão
  });
});

describe('ficha: divs e modo livre', () => {
  it('dimensiona divs aninhados e usa o tamanho resultante para inserir o próximo item', async () => {
    const { addItem, bottomOf, sheetItemSize } = await import('./sheet');
    type Group = Extract<import('./types').SheetItem, { kind: 'group' }>;
    const inner: Group = { kind: 'group', id: 'inner', x: 20, y: 30, w: 8, h: 8, autoSize: true, padding: 4,
      children: [{ kind: 'field', id: 'field', key: 'nome', label: 'Nome', type: 'text', x: 4, y: 160, w: 320, h: 80 }] };
    const outer: Group = { kind: 'group', id: 'outer', x: 10, y: 60, w: 200, h: 100, autoSize: true,
      children: [{ ...inner, id: 'middle', children: [inner] }] };
    expect(sheetItemSize(inner)).toEqual({ w: 332, h: 248 });
    expect(sheetItemSize(outer)).toEqual({ w: 380, h: 316 });
    expect(sheetItemSize({ ...outer, autoSize: undefined })).toEqual({ w: 200, h: 100 });
    expect(addItem([outer], { kind: 'heading', text: 'Próximo' })[1].y).toBe(bottomOf([outer]) + 8);
  });

  it('preserva layout da folha, tamanho automático e ordem de fluxo ao editar o HTML', async () => {
    const { htmlToTemplate, templateToHtml } = await import('./html');
    const parsed = htmlToTemplate('<sheet page="800" layout="grid" cols="3" gap="0" alignitems="center" />\n<group id="auto" autosize="true"></group>\n<p id="pos" x="12" y="24">Segundo</p>');
    const { template, errors } = htmlToTemplate(templateToHtml(parsed.template));
    expect(errors).toEqual([]);
    expect(template.style).toEqual({ page: { w: 800 }, layout: 'grid', cols: 3, gap: 0, alignItems: 'center' });
    expect(template.blocks.map((b) => b.id)).toEqual(['auto', 'pos']);
    expect(template.blocks[0]).toMatchObject({ autoSize: true });
  });

  it('div guarda filhos (em qualquer nível), layouts de fluxo e o HTML estruturado faz ida e volta', async () => {
    const m = await import('./sheet');
    const f = (key: string, x: number, y: number, w = 100, h = 40) => ({ kind: 'field' as const, key, label: key, type: 'number' as const, x, y, w, h, id: key, floating: true });
    let items: import('./types').SheetItem[] = [{ kind: 'group', id: 'g1', floating: true, x: 0, y: 0, w: 400, h: 200, layout: 'grid', cols: 4, gap: 6, wrap: true, alignItems: 'center', justify: 'between', title: 'Atributos', children: [f('for', 0, 0), f('des', 120, 0)] }];
    expect(m.fieldKeys({ blocks: items })).toEqual(['for', 'des']);
    expect(m.findItem(items, 'des')?.kind).toBe('field'); expect(m.parentOf(items, 'des')?.id).toBe('g1'); expect(m.isFlow(items[0])).toBe(true);
    items = m.updateIn(items, 'des', (l) => m.moveItem(l, 'des', { x: 300 }));
    expect(m.findItem(items, 'des')!.x).toBe(300);
    items = m.setChildren(items, 'g1', [...(items[0] as { children: import('./types').SheetItem[] }).children, f('con', 0, 50)]);
    items = m.addItem(items, { kind: 'group', children: [f('inner', 0, 0)] as never, layout: 'row' });                  // div dentro de div
    expect(m.fieldKeys({ blocks: items })).toEqual(['for', 'des', 'con', 'inner']);
    items = m.reparent(items, items[1].id, 'g1');                                                                      // mover o div para dentro do g1
    expect(m.parentOf(items, items.at(-1) ? 'inner' : '')?.kind).toBe('group'); expect(items).toHaveLength(1);
    expect(m.reparent(items, 'g1', 'g1')).toBe(items);                                                              // não vira filho de si
    const h = await import('./html'); const back = h.htmlToTemplate(h.templateToHtml({ blocks: items }));
    expect(back.errors).toEqual([]);
    const g = back.template.blocks[0] as { kind: string; cols: number; layout: string; wrap: boolean; alignItems: string; justify: string; title: string; children: { kind: string }[] };
    expect(g).toMatchObject({ kind: 'group', cols: 4, layout: 'grid', wrap: true, alignItems: 'center', justify: 'between', title: 'Atributos' }); expect(g.children).toHaveLength(4);
    expect(m.fieldKeys({ blocks: m.removeItem(items, 'for') })).not.toContain('for');
    const sh = m.shiftOrder(back.template.blocks.length ? (back.template.blocks[0] as { children: import('./types').SheetItem[] }).children : [], 'des', -1);
    expect(sh[0].id).toBe('des');
  });
  it('estilo CSS completo (margem, padding, borda por lado, degradê, overflow…) faz ida e volta no HTML', async () => {
    const h = await import('./html');
    const st = { margin: [1, 2, 3, 4], pad: [8, 4, 8, 4], borderW: [0, 0, 2, 0], gradient: { from: '#112233', to: 'm3:primary', angle: 45 }, overflow: 'auto', italic: true, underline: true, radius: 6 } as import('./types').ItemStyle;
    const t = { blocks: [{ id: 'a', kind: 'text', text: 'oi', x: 5, y: 6, w: 70, h: 30, floating: true, fill: true, style: st }] } as import('./types').SheetTemplate;
    const back = h.htmlToTemplate(h.templateToHtml(t));
    expect(back.errors).toEqual([]);
    expect(back.template.blocks[0]).toEqual(expect.objectContaining({ id: 'a', x: 5, y: 6, w: 70, h: 30, fill: true, style: st }));
  });
  it('HTML livre: campos e valores padrão são lidos do próprio HTML', async () => {
    const m = await import('./sheet');
    const t = { blocks: [], custom: { html: '<div><field key="for" label="Força" type="number" default="10"></field><input data-field="nome"><textarea data-field="bio"></textarea><input type="checkbox" data-field="vivo" value="true"></div>', css: '.x{}' } };
    expect(m.templateFields(t).map((x) => `${x.key}:${x.type}`)).toEqual(['for:number', 'nome:text', 'bio:longtext', 'vivo:checkbox']);
    expect(m.templateFields(t)[0].default).toBe(10);
    const sys = useApp.getState().createSystem('Livre', ''); useApp.getState().setTemplate(sys, t);
    const id = useApp.getState().createCharacter({ name: 'X', kind: 'pc', tableId: null, systemId: sys });
    expect(useApp.getState().characters.find((c) => c.id === id)!.values.for).toBe(10);                 // padrão vem do modo livre
  });
});

describe('HTML ⇄ visual de mão dupla e fórmulas', () => {
  it('ida e volta sem perdas: página, imagens, tipografia, camada, classe, css, fórmula, tabela e bloco livre', async () => {
    const tpl: import('./types').SheetTemplate = {
      style: { page: { w: 1000, h: 1400 }, background: '#efe3c4', bgImage: 'data:image/png;base64,AAAA', bgFit: 'cover' },
      css: '.td-field { border: 1px solid gold }',
      blocks: [
        { id: 'a1', kind: 'field', key: 'for', label: 'Força', type: 'number', x: 10, y: 20, w: 90, h: 90, floating: true, z: 5, className: 'atributo', css: 'mix-blend-mode: multiply', default: 10,
          style: { font: 'serif', weight: 700, spacing: 2, upper: true, leading: 1.2, valign: 'center', textShadow: 2, bgImage: 'data:image/png;base64,BBBB', bgFit: 'contain', align: 'center', fontSize: 28 } },
        { id: 'a2', kind: 'field', key: 'mod_for', label: 'Mod.', type: 'number', x: 10, y: 120, w: 60, h: 40, floating: true, formula: 'floor((for - 10) / 2)', format: 'signed' },
        { id: 'a3', floating: true, kind: 'field', key: 'inspirado', label: 'Inspiração', type: 'checkbox', x: 0, y: 0, w: 2, h: 1, variant: 'circle' },
        { id: 'a4', floating: true, kind: 'table', key: 'ataques', label: 'Ataques', x: 0, y: 2, w: 6, h: 3, rows: 4, columns: [{ key: 'nome', label: 'Nome, ataque: 1', type: 'text', w: 3 }, { key: 'bonus', label: 'Bônus', type: 'number', w: 1 }] },
        { id: 'a5', floating: true, kind: 'html', x: 6, y: 2, w: 6, h: 3, html: '<div class="x"><b>Olá</b> <span data-value="for"></span></div>' },
        { id: 'a6', floating: true, kind: 'group', x: 0, y: 5, w: 6, h: 2, cols: 3, title: 'Sub', children: [{ id: 'a7', floating: true, kind: 'text', text: 'oi & <tchau>', x: 0, y: 0, w: 3, h: 1, editable: true }] },
      ],
    };
    const assets: Record<string, string> = {};
    const html = templateToHtml(tpl, { assets });
    expect(html).toContain('@img1'); expect(html).not.toContain('base64');                          // imagens ficam em tabela, o HTML continua legível
    const back = htmlToTemplate(html, { assets, css: tpl.css });
    expect(back.errors).toEqual([]);
    expect(back.template).toEqual(tpl);                                                              // idêntico (ids incluídos)
  });
  it('HTML livre digitado vira bloco, <style> vira CSS e o visual continua intacto', () => {
    const r = htmlToTemplate('<field key="a" label="A" type="text" x="0" y="0" w="3" h="1" /><section class="s"><h3>Notas</h3></section><style>.s{color:red}</style>', { css: '.base{}' });
    expect(r.template.blocks.map((b) => b.kind)).toEqual(['field', 'html']);
    expect(r.template.css).toBe('.base{}\n\n.s{color:red}');
    expect((r.template.blocks[1] as { html: string }).html).toBe('<section class="s"><h3>Notas</h3></section>');
  });
  it('fórmulas: matemática segura, campos calculados em cadeia, ciclos e erros', async () => {
    const f = await import('./formula');
    expect(f.evalFormula('floor((for - 10) / 2)', { for: 17 })).toBe(3);
    expect(f.evalFormula('floor((for - 10) / 2)', { for: 8 })).toBe(-1);
    expect(f.evalFormula('prof ? 2 + 1 : 0', { prof: true })).toBe(3);
    expect(f.evalFormula('max(1, 2 ^ 3 ^ 2 / 100) + -(1 + 1)', {})).toBeCloseTo(3.12);
    expect(f.evalFormula('1 / 0', {})).toBe(0);
    expect(Number.isNaN(f.evalFormula('alert(1)', {}))).toBe(true);                                  // função desconhecida
    expect(f.checkFormula('1 +')).toBeTruthy(); expect(f.checkFormula('a.b')).toBeTruthy(); expect(f.checkFormula('floor(a)')).toBeNull();
    const out = f.computeValues({ mod: 'floor((for - 10) / 2)', save: 'mod + (prof ? 2 : 0)', a: 'b + 1', b: 'a + 1' }, { for: 14, prof: true });
    expect(out.mod).toBe(2); expect(out.save).toBe(4); expect(Number.isFinite(out.a as number)).toBe(true);   // ciclo não trava
    expect(f.formatNumber(3, 'signed')).toBe('+3'); expect(f.formatNumber(-1, 'signed')).toBe('-1'); expect(f.formatNumber(2.456, 'dec1')).toBe('2.5');
  });
});

describe('modelo D&D ilustrado', () => {
  it('é uma ficha de página fixa, com fórmulas que funcionam e HTML de ida e volta', async () => {
    const { dndSheet } = await import('./templates'); const sh = await import('./sheet'); const h = await import('./html');
    const t = dndSheet();
    expect(t.style?.page).toEqual({ w: 1000, h: 1414 });
    const keys = sh.fieldKeys(t); expect(keys).toContain('mod_for'); expect(keys).toContain('pe_percepcao'); expect(new Set(keys).size).toBe(keys.length);
    const v = sh.withComputed(t, { for: 17, des: 14, sab: 12, bonus_prof: 2, pe_percepcao_p: true, ts_for_p: true });
    expect(v.mod_for).toBe(3); expect(v.ts_for).toBe(5); expect(v.pe_percepcao).toBe(3); expect(v.percepcao_passiva).toBe(13); expect(v.iniciativa).toBe(2);
    const assets = {}; const back = h.htmlToTemplate(h.templateToHtml(t, { assets }), { assets, css: t.css });
    expect(back.errors).toEqual([]); expect(back.template).toEqual(t);
    expect(sh.formulasOf(t).mod_des).toBe('floor((des - 10) / 2)');
  });
});

describe('mapa: selecionar e editar traços e paredes, fundo em ladrilho', () => {
  const m = () => useMapStore.getState();
  const map = (k: string) => normMap(m().maps[k]);
  it('traços e paredes são selecionáveis, mudam de cor/espessura e se movem depois de postos', () => {
    m().clear('tw'); m().setTool('draw');
    m().tap('tw', { x: 0, y: 100 }); m().tap('tw', { x: 100, y: 100 });
    m().addStroke('tw', { points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], color: '#000', width: 4 });
    const w = map('tw').walls[0], s = map('tw').strokes[0];
    expect(hitTest(map('tw'), { x: 50, y: 101 })).toEqual({ kind: 'wall', id: w.id });
    expect(hitTest(map('tw'), { x: 50, y: 1 })).toEqual({ kind: 'stroke', id: s.id });
    m().updateShape('tw', { kind: 'wall', id: w.id }, { color: '#B3261E', width: 9 });
    m().updateShape('tw', { kind: 'stroke', id: s.id }, { color: '#1E5AA8', dx: 30, dy: 20 });
    expect(map('tw').walls[0]).toMatchObject({ color: '#B3261E', width: 9, from: { x: 0, y: 100 }, to: { x: 100, y: 100 } });
    expect(map('tw').strokes[0]).toMatchObject({ color: '#1E5AA8', points: [{ x: 30, y: 20 }, { x: 130, y: 20 }] });
    m().updateShape('tw', { kind: 'wall', id: w.id }, { dx: 10, dy: -50 });
    expect(map('tw').walls[0]).toMatchObject({ from: { x: 10, y: 50 }, to: { x: 110, y: 50 } });
    expect(hitTest(map('tw'), { x: 60, y: 51 })).toEqual({ kind: 'wall', id: w.id });          // a seleção acompanha a posição nova
    m().removeItem('tw', { kind: 'wall', id: w.id });
    expect(map('tw').walls).toHaveLength(0);
  });
  it('traço desenhado por cima de uma imagem continua selecionável', () => {
    m().clear('tz'); m().addImage('tz', { uri: 'u', w: 200, h: 200 });
    m().addStroke('tz', { points: [{ x: 20, y: 20 }, { x: 150, y: 20 }], color: '#000', width: 4 });
    expect(hitTest(map('tz'), { x: 60, y: 21 })?.kind).toBe('stroke');
  });
  it('fundo guarda repetição e escala da imagem', () => {
    m().setBg('tt', { image: { uri: 'u', w: 64, h: 64 }, repeat: 'tile', imgScale: 2 });
    expect(map('tt').bg).toMatchObject({ repeat: 'tile', imgScale: 2 });
  });
});

describe('chat: anexos', () => {
  it('mensagem pode ter só anexos; texto e anexo vazios não enviam', () => {
    const before = useApp.getState().messages.length;
    useApp.getState().sendMessage('table:t-1', '   ');
    expect(useApp.getState().messages).toHaveLength(before);
    const a = { id: 'f1', name: 'mapa.png', mime: 'image/png', size: 1234, w: 10, h: 20 };
    useApp.getState().sendMessage('table:t-1', '', [a]);
    const m = useApp.getState().messages.at(-1)!;
    expect(m.text).toBe(''); expect(m.attachments).toEqual([a]); expect(m.synced).toBe(false);
    useApp.getState().sendMessage('table:t-1', 'oi');
    expect(useApp.getState().messages.at(-1)!.attachments).toBeUndefined();
  });
  it('armazenamento de arquivos: guarda, lê e cai no servidor quando falta', async () => {
    const { setBlobStore, putBlob, getBlob } = await import('./blobs');
    const { setSyncAdapter } = await import('./sync');
    const mem = new Map<string, Blob>();
    setBlobStore({ put: async (id, d) => { mem.set(id, d); }, get: async (id) => mem.get(id) });
    const up: string[] = [];
    setSyncAdapter({ push: async () => undefined, upload: async (id) => { up.push(id); }, download: async (id) => (id === 'remoto' ? new Blob(['x']) : undefined) });
    await putBlob('a', new Blob(['abc']), { name: 'a.txt', mime: 'text/plain' });
    expect(up).toEqual(['a']); expect(await (await getBlob('a'))!.text()).toBe('abc');
    expect((await getBlob('remoto'))!.size).toBe(1); expect(mem.has('remoto')).toBe(true);     // baixado e guardado
    expect(await getBlob('nada')).toBeUndefined();
    setSyncAdapter(null); setBlobStore(null);
  });
});

describe('modo limpo (site público)', () => {
  it('começa sem mesas nem contas de exemplo, mas com o catálogo oficial', async () => {
    const { cleanData, OFFICIAL_ID } = await import('./app-store');
    const d = cleanData();
    expect(d.meId).toBe(''); expect(d.tables).toHaveLength(0); expect(d.conversations).toHaveLength(0);
    expect(d.users.map((u) => u.id)).toEqual([OFFICIAL_ID]);
    expect(d.systems.length).toBeGreaterThan(0); expect(d.systems.every((s) => s.authorId === OFFICIAL_ID)).toBe(true);
    expect(d.pages.every((p) => p.scope.kind === 'system')).toBe(true);
    useApp.setState(d); const id = useApp.getState().createUser('');
    expect(useApp.getState().meId).toBe(id); expect(useApp.getState().users.find((u) => u.id === id)?.name).toBe('Novo usuário');
  });
});
