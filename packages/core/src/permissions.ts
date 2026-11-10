import type { ID, Permission, RoleDef, Table } from './types';

export const PERMISSIONS: { id: Permission; label: string; help: string; group: 'Mesa' | 'Membros' | 'Conhecimento' | 'Sessão' | 'Conversa' }[] = [
  { id: 'table.manage', label: 'Gerenciar mesa', help: 'Trocar sistema, nome, cor e configurações.', group: 'Mesa' },
  { id: 'channels.manage', label: 'Gerenciar canais', help: 'Criar, renomear, ordenar e dar acesso a canais e categorias.', group: 'Mesa' },
  { id: 'members.invite', label: 'Convidar', help: 'Convidar pessoas e ver o código.', group: 'Membros' },
  { id: 'members.manage', label: 'Gerenciar cargos e membros', help: 'Criar cargos, atribuir e remover membros.', group: 'Membros' },
  { id: 'wiki.edit', label: 'Editar wiki', help: 'Publicar e editar páginas direto.', group: 'Conhecimento' },
  { id: 'wiki.propose', label: 'Propor artigos', help: 'Enviar artigos para aprovação.', group: 'Conhecimento' },
  { id: 'wiki.review', label: 'Aprovar artigos', help: 'Aprovar ou rejeitar propostas.', group: 'Conhecimento' },
  { id: 'map.edit', label: 'Editar mapa', help: 'Importar imagens, paredes, desenho, fundo e a barra rápida.', group: 'Sessão' },
  { id: 'map.tokens', label: 'Mover tokens', help: 'Colocar e apagar tokens.', group: 'Sessão' },
  { id: 'sessions.schedule', label: 'Agendar sessões', help: 'Criar e editar eventos no calendário.', group: 'Sessão' },
  { id: 'npcs.view', label: 'Ver NPCs e monstros', help: 'Acessar fichas do mestre.', group: 'Sessão' },
  { id: 'npcs.manage', label: 'Gerenciar NPCs', help: 'Criar e editar NPCs e monstros.', group: 'Sessão' },
  { id: 'chars.create', label: 'Criar personagens', help: 'Criar personagens na mesa.', group: 'Sessão' },
  { id: 'voice.speak', label: 'Falar na voz', help: 'Falar, abrir câmera e compartilhar tela.', group: 'Conversa' },
  { id: 'chat.send', label: 'Enviar mensagens', help: 'Escrever no chat da mesa.', group: 'Conversa' },
  { id: 'music.control', label: 'Controlar a música da chamada', help: 'Escolher playlists, tocar, pausar e pular faixas para ambientar a sessão.', group: 'Conversa' },
  { id: 'emoji.use', label: 'Usar emojis da mesa e do sistema', help: 'Escolher e digitar :atalhos: de emojis da biblioteca.', group: 'Conversa' },
  { id: 'sounds.use', label: 'Tocar sons da mesa e do sistema', help: 'Usar o soundboard das chamadas.', group: 'Conversa' },
  { id: 'emoji.personal', label: 'Usar emojis pessoais', help: 'Usar seus próprios emojis nesta mesa (os ligados a personagem só valem para personagens desta mesa).', group: 'Conversa' },
  { id: 'sounds.personal', label: 'Tocar sons pessoais', help: 'Usar seus próprios sons nesta mesa.', group: 'Conversa' },
  { id: 'library.manage', label: 'Gerenciar biblioteca da mesa', help: 'Adicionar e remover emojis e sons da mesa.', group: 'Mesa' },
];
export const ALL_PERMISSIONS = PERMISSIONS.map((p) => p.id);

export const ROLE_GM = 'r-gm', ROLE_CO = 'r-co', ROLE_PLAYER = 'r-player', ROLE_OBS = 'r-obs';

/** Ordem = hierarquia (do mais alto para o mais baixo). */
export const defaultRoles = (): RoleDef[] => [
  { id: ROLE_GM, name: 'Mestre', color: '#B3261E', locked: true, permissions: [...ALL_PERMISSIONS] },
  { id: ROLE_CO, name: 'Co-mestre', color: '#B26A00', permissions: ALL_PERMISSIONS.filter((p) => p !== 'table.manage') },
  { id: ROLE_PLAYER, name: 'Jogador', color: '#6750A4', permissions: ['wiki.propose', 'map.tokens', 'chars.create', 'voice.speak', 'chat.send', 'emoji.use', 'sounds.use', 'emoji.personal', 'sounds.personal'] },
  { id: ROLE_OBS, name: 'Observador', color: '#79747E', permissions: ['chat.send', 'emoji.use'] },
];

/** O dono (gmId) sempre pode tudo; os demais, pela soma dos cargos. */
export function can(table: Table | undefined, userId: ID, perm: Permission): boolean {
  if (!table) return false;
  if (table.gmId === userId) return true;
  const m = table.members.find((x) => x.userId === userId);
  if (!m) return false;
  return table.roles.some((r) => m.roleIds.includes(r.id) && r.permissions.includes(perm));
}
/** Cargo de maior hierarquia do membro (cor/ordem na lista). */
export function topRole(table: Table, userId: ID): RoleDef | undefined {
  const m = table.members.find((x) => x.userId === userId);
  if (!m) return undefined;
  if (table.gmId === userId) return table.roles.find((r) => r.id === ROLE_GM);
  return table.roles.find((r) => m.roleIds.includes(r.id));
}
export const roleName = (table: Table, userId: ID) => topRole(table, userId)?.name ?? 'Membro';
