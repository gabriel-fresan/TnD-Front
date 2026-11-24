export type ID = string;

export interface User {
  id: ID; name: string; displayName?: string; pronouns?: string; bio?: string; timezone?: string; email?: string;
  handle?: string; pinnedTables?: ID[]; avatarColor?: string; avatarUri?: string; library?: LibItem[]; credential?: { salt: string; hash: string; updatedAt: number }; createdAt?: number;
}

/* ---------- Ficha (template) — bento grid ---------- */
export type FieldType = 'text' | 'number' | 'longtext' | 'checkbox' | 'image';
/** Aparência de um item. Cores: hex, 'transparent' ou 'm3:<papel>' (resolvido pelo tema, claro/escuro). */
/** Quatro lados em px, como no CSS: [cima, direita, baixo, esquerda]. */
export type Sides = [number, number, number, number];
export interface ItemStyle {
  /** Caixa: margem (só vale dentro de um div em fluxo), padding e espessura da borda por lado (sobrepõe `border`). */
  margin?: Sides; pad?: Sides; borderW?: Sides;
  /** Degradê de fundo (cor inicial, final e ângulo em graus), desenhado sob a imagem de fundo. */
  gradient?: { from: string; to: string; angle: number };
  overflow?: 'visible' | 'hidden' | 'auto'; italic?: boolean; underline?: boolean;
  rotate?: number; radius?: number; bg?: string; border?: number; borderColor?: string; borderStyle?: 'solid' | 'dashed' | 'dotted';
  color?: string; fontSize?: number; align?: 'left' | 'center' | 'right'; opacity?: number; shadow?: 0 | 1 | 2 | 3;
  /** Tipografia: família genérica (serif, sans, mono, cursive, fantasy) ou nome CSS; peso 100–900; espaçamento (px); caixa alta; entrelinha; alinhamento vertical; sombra do texto. */
  font?: string; weight?: number; spacing?: number; upper?: boolean; leading?: number; valign?: 'top' | 'center' | 'bottom'; textShadow?: 0 | 1 | 2 | 3;
  /** Imagem de fundo do item (moldura, textura, ornamento). */
  bgImage?: string; bgFit?: 'cover' | 'contain' | 'fill';
  /** Onde fica o rótulo de um campo/tabela: em cima (padrão), embaixo ou oculto. */
  labelPos?: 'top' | 'bottom' | 'hidden';
}
export interface SheetLayout {
  layout?: 'free' | 'row' | 'column' | 'grid';
  cols?: number; gap?: number; wrap?: boolean;
  alignItems?: 'start' | 'center' | 'end' | 'stretch'; justify?: 'start' | 'center' | 'end' | 'between' | 'around';
}
/** Aparência e disposição dos itens da folha inteira. Sem layout explícito, usa posições livres. */
export interface SheetStyle extends SheetLayout {
  background?: string; radius?: number; border?: number; borderColor?: string; padding?: number;
  /** Tamanho da folha (px). Sem `h`, a altura acompanha o conteúdo. Com `page` definido a folha é sempre escalada para caber na tela (estilo pôster). */
  page?: { w: number; h?: number };
  bgImage?: string; bgFit?: 'cover' | 'contain' | 'fill';
}
/** `locked`: só o mestre/autor edita o valor. `editable` (título/nota): o texto pode ser reescrito em cada ficha. */
interface ItemBase {
  id: ID; x: number; y: number; w: number; h: number; /** @deprecated tudo é posicionado em px; mantido só para ler fichas antigas */ floating?: boolean; style?: ItemStyle; locked?: boolean; editable?: boolean;
  /** Camada (z-index): maior = mais à frente. */ z?: number;
  /** Dentro de um layout em fluxo: ocupa o espaço que sobra no eixo principal. */ fill?: boolean;
  /** Classe CSS extra e declarações CSS soltas do item (o CSS da folha pode mirar `.td-item`, `.td-field`, `#id`…). */ className?: string; css?: string;
}
/** Coluna de uma tabela dinâmica. */
export interface TableCol { key: string; label: string; type: 'text' | 'number' | 'checkbox'; w?: number }
/** x,y,w,h em pixels. Num div em fluxo (linha/coluna/grade) x,y são ignorados e w,h são o tamanho do item. */
export type SheetItem = ItemBase & (
  | { kind: 'heading'; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'field'; key: string; label: string; type: FieldType; wikiPageId?: ID; default?: string | number | boolean;
      /** Campo calculado: expressão com as chaves de outros campos, ex.: floor((for - 10) / 2). Não é digitado. */ formula?: string;
      format?: 'signed' | 'int' | 'dec1'; /** Aparência da caixa de marcar. */ variant?: 'box' | 'circle' | 'dot' | 'star'; placeholder?: string }
  /** Tabela dinâmica (ataques, inventário…): quem preenche adiciona e remove linhas. O valor é guardado como JSON. */
  | { kind: 'table'; key: string; label: string; columns: TableCol[]; rows?: number; header?: boolean }
  /** Bloco de HTML livre (sanitizado, sem scripts) para o que o visual não cobre. */
  | { kind: 'html'; html: string }
  | { kind: 'shape'; shape: 'rect' | 'ellipse' | 'line' }
  | { kind: 'image'; uri: string; fit?: 'cover' | 'contain' }
  /** Div: container editável que aceita qualquer item (inclusive outros divs).
      layout: 'free' (filhos em x,y px, padrão), 'row' | 'column' (flex) ou 'grid' (CSS grid com `cols` colunas). */
  | (SheetLayout & { kind: 'group'; children: SheetItem[]; padding?: number; title?: string; autoSize?: boolean })
);
export type SheetBlock = SheetItem;
/** Modo livre: HTML e CSS escritos à mão (sem scripts). Campos: <field key="…"> ou data-field="…". */
export interface CustomSheet { html: string; css: string }
export interface SheetTemplate { blocks: SheetItem[]; style?: SheetStyle; /** CSS da folha (vale só nela; mira .td-item, .td-field, #id…) */ css?: string; /** legado: se existir, a ficha é desenhada a partir disto (os blocos ficam de reserva) */ custom?: CustomSheet; }

/* ---------- Domínio ---------- */
export type AssetKind = 'token' | 'image' | 'prop';
/** Recurso reutilizável no mapa (token, imagem, objeto). */
/** Parâmetros de um token gerado (permite desenhar sem SVG-em-Image, que o React Native não suporta). */
export interface TokenGen { color: string; shape: 'circle' | 'square'; text: string; }
export interface AssetPreset { id: ID; name: string; kind: AssetKind; uri: string; w: number; h: number; gen?: TokenGen; }
/** Emoji (imagem ou glifo unicode) ou som da biblioteca de um sistema, mesa ou usuário. `code` é o atalho :code:. */
export type LibKind = 'emoji' | 'sound';
export interface LibItem { id: ID; kind: LibKind; name: string; code: string; uri: string; glyph?: string; volume?: number; characterId?: ID | null; }
/** Ficha extra de um sistema: um tipo (substitui a principal, ex.: NPC) ou uma expansão (soma-se a ela, ex.: grimório). */
export interface SystemSheet { id: ID; name: string; kind: 'type' | 'expansion'; description?: string; template: SheetTemplate; }
export interface System {
  id: ID; name: string; summary: string; authorId: ID;
  published: boolean; tags?: string[]; template: SheetTemplate; sheets?: SystemSheet[]; assets: AssetPreset[]; library: LibItem[]; updatedAt: number;
}
export type Permission =
  | 'table.manage' | 'members.invite' | 'members.manage' | 'wiki.edit' | 'wiki.propose' | 'wiki.review'
  | 'map.edit' | 'map.tokens' | 'npcs.view' | 'npcs.manage' | 'chars.create' | 'voice.speak' | 'chat.send'
  | 'channels.manage' | 'sessions.schedule'
  | 'music.control' | 'emoji.use' | 'sounds.use' | 'emoji.personal' | 'sounds.personal' | 'library.manage';
export interface RoleDef { id: ID; name: string; color: string; permissions: Permission[]; locked?: boolean; }
export interface Member { userId: ID; roleIds: ID[]; }
export interface Invite { userId: ID; status: 'pending' | 'declined'; }
/* ---------- Canais e categorias (cada mesa monta os seus) ---------- */
export type ChannelKind = 'session' | 'voice' | 'chat' | 'wiki' | 'notes' | 'calendar' | 'characters' | 'npcs';
/** Cargos que podem ver/escrever. Lista vazia ou ausente = herda das permissões do cargo. */
export interface ChannelAccess { view?: ID[]; write?: ID[]; }
/** Ocultação total: quem está na lista não vê nem acessa (o mestre e quem gerencia canais sempre veem). */
export interface HiddenFrom { roles?: ID[]; users?: ID[]; }
export interface Channel { id: ID; categoryId: ID; kind: ChannelKind; name: string; description?: string; hidden?: boolean; hiddenFrom?: HiddenFrom; access?: ChannelAccess; convId?: ID; }
/** Faixa de uma playlist: arquivo de áudio (guardado no dispositivo) ou ambiência gerada na hora. */
export type AmbientPreset = 'rain' | 'wind' | 'fire' | 'drone';
export interface Track { id: ID; name: string; artist?: string; album?: string; /** Tem capa guardada no dispositivo. */ cover?: boolean; src: { kind: 'file'; /** arquivo no servidor (/media); igual ao id da faixa */ mediaId?: ID } | { kind: 'ambient'; preset: AmbientPreset } }
/** Playlist = lista ordenada de faixas da biblioteca da mesa (uma faixa pode estar em várias ou em nenhuma). */
export interface Playlist { id: ID; name: string; by?: ID; trackIds: ID[] }
export interface Category { id: ID; name: string; hidden?: boolean; hiddenFrom?: HiddenFrom; }
export interface Table {
  id: ID; name: string; description: string; gmId: ID; systemId: ID | null; color?: string; banner?: { uri?: string; color?: string };
  categories: Category[]; channels: Channel[]; library: LibItem[]; tracks?: Track[]; playlists?: Playlist[];
  members: Member[]; roles: RoleDef[]; assets: AssetPreset[]; invites: Invite[]; inviteCode: string; inviteExpiresAt?: string; inviteMaxUses?: number; inviteUses?: number; createdAt: number;
}
/** `ch`: canal de wiki (mesas com várias wikis). Ausente = wiki padrão. */
export type WikiScope = { kind: 'system' | 'table'; id: ID; ch?: ID };
export type PageStatus = 'published' | 'pending' | 'rejected';
export interface WikiPage {
  id: ID; scope: WikiScope; title: string; body: string;
  authorId: ID; status: PageStatus; updatedAt: number; folder?: string;
}
export type CharacterKind = 'pc' | 'npc' | 'monster';
export type FieldValue = string | number | boolean;
export interface Character {
  id: ID; name: string; kind: CharacterKind; ownerId: ID;
  tableId: ID | null; channelId?: ID | null; sheetId?: ID | null; variantId?: ID | null; expansionIds?: ID[]; systemId: ID | null; values: Record<string, FieldValue>; texts?: Record<ID, string>; updatedAt: number;
}
export interface Note {
  id: ID; ownerId: ID; tableId: ID | null; channelId?: ID | null; title: string; body: string; updatedAt: number; createdAt: number;
  folder?: string; tags: string[]; pinned?: boolean; order: number; color?: string;
}

/* ---------- Calendário de sessões ---------- */
export type Rsvp = 'yes' | 'no' | 'maybe';
export interface Audience { kind: 'all' | 'roles' | 'members'; roleIds?: ID[]; memberIds?: ID[]; }
export interface Recurrence { freq: 'weekly' | 'biweekly' | 'monthly'; until?: number; }
export interface CalEvent {
  id: ID; tableId: ID; channelId: ID | null; title: string; description: string; where?: string;
  start: number; durationMin: number; audience: Audience; recurrence?: Recurrence; reminderMin: number | null;
  /** RSVP por ocorrência: chave = início (ms) da ocorrência. */
  rsvp: Record<string, Record<ID, Rsvp>>; createdBy: ID;
}

export type ConversationKind = 'dm' | 'group' | 'table';
export interface Conversation { id: ID; kind: ConversationKind; name: string; memberIds: ID[]; tableId: ID | null; }
/** Arquivo anexado a uma mensagem. Os bytes ficam no armazenamento de arquivos (id = `id`); `uri` é só uma referência local (celular). */
export interface Attachment { id: ID; name: string; mime: string; size: number; w?: number; h?: number; uri?: string }
export interface Message { id: ID; conversationId: ID; authorId: ID; text: string; at: number; synced: boolean; attachments?: Attachment[]; }

export interface OutboxItem { id: ID; entity: string; entityId: ID; op: 'upsert' | 'delete'; at: number; }

/* ---------- Mapa / dados ---------- */
/** Amizade: pedido de `from` para `to`; vira "accepted" quando o outro aceita. */
export interface Friendship { id: ID; from: ID; to: ID; status: 'pending' | 'accepted'; at: number; }
/** Mapa da biblioteca pessoal (o conteúdo fica no map-store, chave `lib/<id>`). */
/** Ficha avulsa: um modelo de ficha que não pertence a nenhum sistema. */
export interface SavedSheet { id: ID; ownerId: ID; name: string; template: SheetTemplate; updatedAt: number; published?: boolean; summary?: string; tags?: string[]; }
export interface SavedMap { id: ID; ownerId: ID; name: string; systemId: ID | null; updatedAt: number; published?: boolean; summary?: string; tags?: string[]; }

export type Tool = 'select' | 'tokens' | 'draw' | 'pen' | 'erase';
export interface Point { x: number; y: number; }
export interface Token { id: ID; x: number; y: number; uri?: string; gen?: TokenGen; label?: string; size?: number; rotation?: number; }
export interface Wall { id: ID; from: Point; to: Point; /** Cor e espessura próprias (padrão: cor do texto do tema, 5). */ color?: string; width?: number; }
export interface MapImage { id: ID; uri: string; gen?: TokenGen; x: number; y: number; w: number; h: number; rotation?: number; }
export interface Stroke { id: ID; points: Point[]; color: string; width: number; }
export interface MapBg {
  color?: string; grid: 'dots' | 'lines' | 'none'; size: number; /** Prende tokens, imagens e paredes à grade. */ snap?: boolean; image?: { uri: string; w: number; h: number };
  /** Repetição da imagem de fundo: uma vez (padrão), ladrilho nos dois eixos, só horizontal ou só vertical; `imgScale` = tamanho relativo (1 = original). */
  repeat?: 'none' | 'tile' | 'x' | 'y'; imgScale?: number;
}
export interface MapData { tokens: Token[]; walls: Wall[]; images: MapImage[]; strokes: Stroke[]; bg: MapBg; }
export type MapSel = { kind: 'token' | 'image' | 'stroke' | 'wall'; id: ID };

export type DieSides = 2 | 4 | 6 | 8 | 10 | 12 | 20 | 100;
export interface DiceRoll { id: ID; notation: string; rolls: number[]; /** parcelas, quando há mais de um tipo de dado */ terms?: { count: number; sides: number; rolls: number[] }[]; modifier: number; total: number; at: number; /** quem rolou (rolagens de outras pessoas da mesa) */ by?: ID; }
