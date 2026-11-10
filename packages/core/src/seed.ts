import { fromLegacy, LegacyBlock } from './sheet';
import { dndSheet } from './templates';
import { assets2d6, assetsD20 } from './assets';
import { defaultRoles, ROLE_CO, ROLE_GM, ROLE_OBS, ROLE_PLAYER } from './permissions';
import { defaultChannels } from './channels';
import { toneWav } from './library';
import type { LibItem } from './types';
import type { MapData, SavedMap, SavedSheet, Friendship, CalEvent, Character, Conversation, Message, Note, System, Table, User, WikiPage } from './types';

const now = Date.now();
export const users: User[] = [
  { id: 'u1', handle: 'gabriel', pinnedTables: ['t-1', 't-2'], name: 'Gabriel', email: 'gabriel@exemplo.com', timezone: 'America/Sao_Paulo', pronouns: 'ele/dele', bio: 'Mestre de plantão.', createdAt: now,
    library: [{ id: 'l-u1-cafe', kind: 'emoji', name: 'Café', code: 'cafe', uri: '', glyph: '☕' }, { id: 'l-u1-arco', kind: 'emoji', name: 'Arco da Aria', code: 'arco_aria', uri: '', glyph: '🏹', characterId: 'c-1' }] },
  { id: 'u2', handle: 'alice', pinnedTables: ['t-1', 't-2'], name: 'Alice', timezone: 'America/Sao_Paulo', createdAt: now }, { id: 'u3', handle: 'bruno', pinnedTables: ['t-1', 't-3'], name: 'Bruno', timezone: 'America/Sao_Paulo', createdAt: now }, { id: 'u4', handle: 'carla', pinnedTables: ['t-1'], name: 'Carla', timezone: 'America/Sao_Paulo', createdAt: now },
];

const emo = (code: string, name: string, glyph: string): LibItem => ({ id: `l-${code}`, kind: 'emoji', name, code, uri: '', glyph });
const snd = (code: string, name: string, hz: number, ms: number): LibItem => ({ id: `l-${code}`, kind: 'sound', name, code, uri: toneWav(hz, ms), volume: 0.8 });
const libD20 = (): LibItem[] => [emo('dado', 'Dado', '🎲'), emo('espada', 'Espada', '⚔️'), emo('escudo', 'Escudo', '🛡️'), emo('caveira', 'Caveira', '💀'), emo('magia', 'Magia', '🪄'),
  snd('acerto', 'Acerto crítico', 880, 180), snd('falha', 'Falha crítica', 196, 380), snd('alerta', 'Alerta', 660, 420)];

const attr = (key: string, label: string, wiki: string): LegacyBlock =>
  ({ kind: 'field', key, label, type: 'number', cols: 1, wikiPageId: wiki });

export const systems: System[] = [
  {
    id: 'sys-d20', name: 'd20 Básico', summary: 'Sistema clássico de fantasia com seis atributos e testes de d20.',
    authorId: 'u3', published: true, tags: ['Fantasia', 'd20', 'Clássico'], updatedAt: now, assets: assetsD20(), library: libD20(),
    template: { blocks: fromLegacy([
      { kind: 'heading', text: 'Atributos' },
      attr('for', 'Força', 'w-d20-attr'), attr('des', 'Destreza', 'w-d20-attr'), attr('con', 'Constituição', 'w-d20-attr'),
      attr('int', 'Inteligência', 'w-d20-attr'), attr('sab', 'Sabedoria', 'w-d20-attr'), attr('car', 'Carisma', 'w-d20-attr'),
      { kind: 'heading', text: 'Combate' },
      { kind: 'field', key: 'hp', label: 'Pontos de Vida', type: 'number', cols: 2, wikiPageId: 'w-d20-combat' },
      { kind: 'field', key: 'ca', label: 'Classe de Armadura', type: 'number', cols: 2, wikiPageId: 'w-d20-combat' },
      { kind: 'heading', text: 'História' },
      { kind: 'field', key: 'bio', label: 'Biografia', type: 'longtext', cols: 4 },
    ]) },
  },
  {
    id: 'sys-2d6', name: 'Aventura 2d6', summary: 'Sistema leve e narrativo: role 2d6 e some o atributo.',
    authorId: 'u4', published: true, tags: ['Narrativo', 'Leve', '2d6'], updatedAt: now, assets: assets2d6(), library: [emo('sorte', 'Trevo da sorte', '🍀'), snd('ding', 'Ding', 988, 220)],
    template: { blocks: fromLegacy([
      { kind: 'heading', text: 'Traços' },
      { kind: 'field', key: 'corpo', label: 'Corpo', type: 'number', cols: 2 },
      { kind: 'field', key: 'mente', label: 'Mente', type: 'number', cols: 2 },
      { kind: 'field', key: 'sorte', label: 'Sorte', type: 'number', cols: 2 },
      { kind: 'field', key: 'vida', label: 'Vida', type: 'number', cols: 2 },
      { kind: 'field', key: 'equip', label: 'Equipamento', type: 'longtext', cols: 4 },
    ]) },
  },
];

const page = (id: string, kind: 'system' | 'table', sid: string, title: string, body: string, authorId: string, status: WikiPage['status'] = 'published', folder?: string): WikiPage =>
  ({ id, scope: { kind, id: sid }, title, body, authorId, status, updatedAt: now, ...(folder ? { folder } : {}) });

export const wikiPages: WikiPage[] = [
  page('w-d20-intro', 'system', 'sys-d20', 'Introdução', '# d20 Básico\nUm sistema de fantasia heroica. Veja [[Atributos]] e [[Combate]].\n- Role 1d20 + modificador\n- Compare com a dificuldade', 'u3'),
  page('w-d20-attr', 'system', 'sys-d20', 'Atributos', '# Atributos\nSeis atributos de 1 a 20. O modificador é (valor − 10) / 2, arredondado para baixo.\n- Força: ataques corpo a corpo\n- Destreza: defesa e furtividade\nVeja [[Combate]].', 'u3', 'published', 'Regras'),
  page('w-d20-combat', 'system', 'sys-d20', 'Combate', '# Combate\nRole iniciativa (1d20 + Destreza). Ataque com 1d20 + modificador contra a [[Atributos|Classe de Armadura]].', 'u3', 'published', 'Regras'),
  page('w-2d6-intro', 'system', 'sys-2d6', 'Como jogar', '# Aventura 2d6\nRole 2d6 e some o traço relevante.\n- 10+ sucesso total\n- 7–9 sucesso com custo\n- 6− falha', 'u4'),
  page('w-t1-world', 'table', 't-1', 'O Mundo', '# O Mundo de Eldoria\nUm reino à beira da guerra. Veja [[Facções]].', 'u1'),
  page('w-t1-fac', 'table', 't-1', 'Facções', '# Facções\n- A Guilda do Corvo\n- Os Cavaleiros de Prata\n#mundo', 'u1', 'published', 'Mundo'),
  page('w-t1-alice', 'table', 't-1', 'A Taverna do Javali', '# A Taverna do Javali\nPonto de encontro do grupo, comandada por uma anã rabugenta.', 'u2', 'pending'),
];

/** Mesa de exemplo com um segundo grupo em paralelo (outro mapa, voz e chat) e o grupo antigo como canal de chat. */
function withGroupB(d: ReturnType<typeof defaultChannels>) {
  return {
    categories: [...d.categories, { id: 'cat-b', name: 'Grupo B (quintas)' }],
    channels: [
      ...d.channels.slice(0, 4), { id: 'c-g1', categoryId: 'cat-chat', kind: 'chat' as const, name: 'Jogadores de Eldoria', convId: 'g-1' }, ...d.channels.slice(4),
      { id: 'c-b-session', categoryId: 'cat-b', kind: 'session' as const, name: 'Mapa — Grupo B' },
      { id: 'c-b-voice', categoryId: 'cat-b', kind: 'voice' as const, name: 'Voz — Grupo B' },
      { id: 'c-b-chat', categoryId: 'cat-b', kind: 'chat' as const, name: 'Chat — Grupo B' },
    ],
  };
}

export const tables: Table[] = [
  { id: 't-1', name: 'Campanha Exemplo', description: 'Aventura de fantasia em Eldoria.', gmId: 'u1', systemId: 'sys-d20',
    members: [{ userId: 'u1', roleIds: [ROLE_GM] }, { userId: 'u2', roleIds: [ROLE_CO] }, { userId: 'u3', roleIds: [ROLE_PLAYER] }, { userId: 'u4', roleIds: [ROLE_OBS] }],
    roles: defaultRoles(), assets: [], library: [emo('corvo', 'Corvo', '🐦'), snd('gongo', 'Gongo', 150, 700)], invites: [], inviteCode: 'ELDOR1', createdAt: now, ...withGroupB(defaultChannels()) },
  { id: 't-2', name: 'Mesa da Alice', description: 'One-shot narrativo.', gmId: 'u2', systemId: 'sys-2d6',
    members: [{ userId: 'u2', roleIds: [ROLE_GM] }, { userId: 'u1', roleIds: [ROLE_PLAYER] }], roles: defaultRoles(), assets: [], library: [], invites: [], inviteCode: 'ALICE2', createdAt: now, ...defaultChannels() },
  { id: 't-3', name: 'Mesa do Bruno', description: 'Masmorra de teste.', gmId: 'u3', systemId: null,
    members: [{ userId: 'u3', roleIds: [ROLE_GM] }], roles: defaultRoles(), assets: [], library: [], invites: [{ userId: 'u1', status: 'pending' }], inviteCode: 'BRUNO3', createdAt: now, ...defaultChannels() },
];

export const characters: Character[] = [
  { id: 'c-1', name: 'Aria, a Arqueira', kind: 'pc', ownerId: 'u1', tableId: null, systemId: 'sys-d20', values: { for: 10, des: 16, hp: 12 }, updatedAt: now },
  { id: 'c-2', name: 'Goblin Batedor', kind: 'monster', ownerId: 'u1', tableId: 't-1', systemId: 'sys-d20', values: { hp: 7, ca: 13 }, updatedAt: now },
  { id: 'c-3', name: 'Lorde Varek', kind: 'npc', ownerId: 'u1', tableId: 't-1', systemId: 'sys-d20', values: { hp: 30, ca: 16, bio: 'Nobre ambicioso.' }, updatedAt: now },
];

export const notes: Note[] = [
  { id: 'n-1', ownerId: 'u1', tableId: 't-1', title: 'Plano da sessão 1', body: 'Apresentar a taverna e o gancho principal.', updatedAt: now, createdAt: now, tags: ['sessão'], folder: 'Planejamento', pinned: true, order: 1 },
  { id: 'n-2', ownerId: 'u1', tableId: null, title: 'Ideias soltas', body: 'Um mercado flutuante...', updatedAt: now, createdAt: now, tags: ['ideia'], order: 2 },
  { id: 'n-3', ownerId: 'u1', tableId: 't-1', title: 'Gancho da Guilda do Corvo', body: 'Os corvos roubam o mapa.', updatedAt: now, createdAt: now, tags: ['sessão', 'npc'], folder: 'Planejamento', order: 3 },
];

const nextFriday20 = (() => { const d = new Date(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7)); d.setHours(20, 0, 0, 0); return d.getTime(); })();
export const friendships: Friendship[] = [
  { id: 'f-1', from: 'u1', to: 'u2', status: 'accepted', at: now },
  { id: 'f-2', from: 'u3', to: 'u1', status: 'pending', at: now },
  { id: 'f-3', from: 'u1', to: 'u4', status: 'pending', at: now },
];

export const events: CalEvent[] = [
  { id: 'e-1', tableId: 't-1', channelId: 'c-calendar', title: 'Sessão semanal — Eldoria', description: 'Capítulo 3: a travessia do rio.', where: 'Voz — canal "Voz" da mesa', start: nextFriday20, durationMin: 180,
    audience: { kind: 'all' }, recurrence: { freq: 'weekly' }, reminderMin: 60, rsvp: {}, createdBy: 'u1' },
  { id: 'e-2', tableId: 't-1', channelId: 'c-calendar', title: 'Grupo B — one-shot', description: '', start: nextFriday20 + 5 * 86400000 - 3600000, durationMin: 120,
    audience: { kind: 'members', memberIds: ['u1', 'u3'] }, reminderMin: 30, rsvp: {}, createdBy: 'u1' },
];

export const conversations: Conversation[] = [
  { id: 'table:t-1', kind: 'table', name: 'Campanha Exemplo', memberIds: [], tableId: 't-1' },
  { id: 'table:t-2', kind: 'table', name: 'Mesa da Alice', memberIds: [], tableId: 't-2' },
  { id: 'table:t-3', kind: 'table', name: 'Mesa do Bruno', memberIds: [], tableId: 't-3' },
  { id: 'dm:u1:u2', kind: 'dm', name: '', memberIds: ['u1', 'u2'], tableId: null },
  { id: 'g-1', kind: 'group', name: 'Jogadores de Eldoria', memberIds: ['u1', 'u2', 'u3'], tableId: 't-1' },
];

export const messages: Message[] = [
  { id: 'm-1', conversationId: 'dm:u1:u2', authorId: 'u2', text: 'Oi! Posso escrever um artigo sobre a taverna?', at: now - 60000, synced: true },
  { id: 'm-2', conversationId: 'table:t-1', authorId: 'u3', text: 'Pronto para a sessão!', at: now - 30000, synced: true },
];

export const seedAssets: Record<string, import('./types').AssetPreset[]> = { 'sys-d20': assetsD20(), 'sys-2d6': assets2d6() };

/* ---------- Fichas e mapas publicados na comunidade (marketplace) ---------- */
const fld = (key: string, label: string, type: 'number' | 'text' | 'longtext' = 'number', cols = 1): LegacyBlock => ({ kind: 'field', key, label, type, cols });
export const librarySheets: SavedSheet[] = [
  { id: 'sh-dnd5e', ownerId: 'u3', name: 'Ficha D&D (modelo ilustrado)', summary: 'Página única com atributos em molduras, modificadores calculados, perícias com proficiência, tabela de ataques, PV e testes contra a morte.', tags: ['D&D', '5e', 'Modelo', 'Ficha completa'], published: true, updatedAt: now - 3600000, template: dndSheet() },
  { id: 'sh-npc', ownerId: 'u3', name: 'NPC rápido', summary: 'Ficha enxuta para figurantes: nome, papel, vida e uma anotação.', tags: ['NPC', 'Rápida', 'Sistema livre'], published: true, updatedAt: now - 86400000 * 6,
    template: { blocks: fromLegacy([{ kind: 'heading', text: 'NPC' }, fld('papel', 'Papel', 'text', 2), fld('hp', 'Vida', 'number', 2), fld('nota', 'Anotações', 'longtext', 4)]) } },
  { id: 'sh-inv', ownerId: 'u2', name: 'Inventário e peso', summary: 'Moedas, carga e lista de itens — bom como expansão de qualquer sistema.', tags: ['Inventário', 'Expansão', 'Sistema livre'], published: true, updatedAt: now - 86400000 * 3,
    template: { blocks: fromLegacy([{ kind: 'heading', text: 'Carga' }, fld('po', 'Ouro', 'number'), fld('pp', 'Prata', 'number'), fld('peso', 'Peso', 'number', 2), fld('itens', 'Itens', 'longtext', 4)]) } },
  { id: 'sh-mago', ownerId: 'u4', name: 'Grimório de magias', summary: 'Espaços de magia por círculo e lista de magias preparadas.', tags: ['Magia', 'Expansão', 'Fantasia'], published: true, updatedAt: now - 86400000,
    template: { blocks: fromLegacy([{ kind: 'heading', text: 'Espaços de magia' }, fld('c1', '1º círculo'), fld('c2', '2º círculo'), fld('c3', '3º círculo'), fld('c4', '4º círculo'), fld('prep', 'Preparadas', 'longtext', 4)]) } },
];
const mk = (patch: Partial<MapData>): MapData => ({ tokens: [], walls: [], images: [], strokes: [], bg: { grid: 'lines', size: 48 }, ...patch });
const room = (x: number, y: number, w: number, h: number) => [
  { from: { x, y }, to: { x: x + w, y } }, { from: { x: x + w, y }, to: { x: x + w, y: y + h } }, { from: { x: x + w, y: y + h }, to: { x, y: y + h } }, { from: { x, y: y + h }, to: { x, y } },
];
export const libraryMapData: Record<string, MapData> = {
  'mp-taverna': mk({ bg: { grid: 'lines', size: 48, snap: true }, walls: room(96, 96, 576, 384).map((w, i) => ({ id: 'w' + i, ...w })), tokens: [{ id: 'k1', x: 168, y: 168, size: 48, label: 'Balcão' }, { id: 'k2', x: 456, y: 312, size: 48, label: 'Mesa' }] }),
  'mp-masmorra': mk({ bg: { grid: 'lines', size: 48, snap: true, color: '#2b2630' }, walls: [...room(96, 96, 240, 192), ...room(432, 192, 288, 240), { from: { x: 336, y: 192 }, to: { x: 432, y: 192 } }, { from: { x: 336, y: 240 }, to: { x: 432, y: 240 } }].map((w, i) => ({ id: 'w' + i, ...w })), tokens: [{ id: 'k1', x: 216, y: 192, size: 48, label: 'Goblin' }] }),
  'mp-floresta': mk({ bg: { grid: 'dots', size: 36, color: '#dfe9d2' }, tokens: [{ id: 'k1', x: 216, y: 144, size: 48, label: 'Carvalho' }, { id: 'k2', x: 504, y: 288, size: 48, label: 'Fogueira' }] }),
};
export const libraryMaps: SavedMap[] = [
  { id: 'mp-taverna', ownerId: 'u2', name: 'Taverna do Javali', systemId: null, summary: 'Salão único com balcão e mesas — pronto para brigas de bar.', tags: ['Cidade', 'Interior', 'Grade'], published: true, updatedAt: now - 86400000 * 5 },
  { id: 'mp-masmorra', ownerId: 'u3', name: 'Masmorra de duas salas', systemId: 'sys-d20', summary: 'Duas salas ligadas por um corredor, fundo escuro, com snap na grade.', tags: ['Masmorra', 'Interior', 'Grade', 'Fantasia'], published: true, updatedAt: now - 86400000 * 2 },
  { id: 'mp-floresta', ownerId: 'u4', name: 'Clareira na floresta', systemId: null, summary: 'Mapa aberto para encontros ao ar livre, sem paredes.', tags: ['Exterior', 'Natureza'], published: true, updatedAt: now - 86400000 * 4 },
];

/** Música inicial de toda mesa: ambiências geradas na hora (sem arquivo), numa playlist “Ambientes”. */
export const ambientMusic = (by?: string): { tracks: import('./types').Track[]; playlists: import('./types').Playlist[] } => {
  const tracks: import('./types').Track[] = [
    { id: 'tr-chuva', name: 'Chuva', artist: 'Ambiência', src: { kind: 'ambient', preset: 'rain' } },
    { id: 'tr-vento', name: 'Vento', artist: 'Ambiência', src: { kind: 'ambient', preset: 'wind' } },
    { id: 'tr-fogueira', name: 'Fogueira', artist: 'Ambiência', src: { kind: 'ambient', preset: 'fire' } },
    { id: 'tr-tensao', name: 'Tensão', artist: 'Ambiência', src: { kind: 'ambient', preset: 'drone' } },
  ];
  return { tracks, playlists: [{ id: 'pl-ambientes', name: 'Ambientes', by, trackIds: tracks.map((x) => x.id) }] };
};
for (const t of tables) Object.assign(t, ambientMusic(t.gmId));
