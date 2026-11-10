import { matchPath, useLocation } from 'react-router-dom';

export type SettingsSection = 'geral' | 'canais' | 'membros' | 'cargos' | 'biblioteca';
export const SETTINGS_SECTIONS: SettingsSection[] = ['geral', 'canais', 'membros', 'cargos', 'biblioteca'];
export type CreatePage = 'characters' | 'notes' | 'sheets' | 'systems' | 'maps';
export type Ctx =
  | { kind: 'table'; tableId: string; channelId?: string; sub?: string; settings?: SettingsSection }
  | { kind: 'home'; page: 'overview' | 'calendar' }
  | { kind: 'social'; page: 'add' | 'chats' }
  | { kind: 'market' }
  | { kind: 'create'; page: CreatePage }
  | { kind: 'account' };

/** Em que "área" do app o usuário está: define o item ativo no trilho, o painel lateral, o título e a cor. */
export function useRouteContext(): Ctx {
  const { pathname: p } = useLocation();
  const s = matchPath('/tables/:id/settings/:section?', p);
  if (s) return { kind: 'table', tableId: s.params.id!, settings: (SETTINGS_SECTIONS.includes(s.params.section as SettingsSection) ? s.params.section : 'geral') as SettingsSection };
  const t = matchPath('/tables/:id/:channelId?/:sub?', p);
  if (t) return { kind: 'table', tableId: t.params.id!, channelId: t.params.channelId, sub: t.params.sub };
  if (p.startsWith('/marketplace') || p.startsWith('/systems')) return { kind: 'market' };
  if (p.startsWith('/settings')) return { kind: 'account' };
  if (p.startsWith('/social/add')) return { kind: 'social', page: 'add' };
  if (p.startsWith('/social') || p.startsWith('/chats')) return { kind: 'social', page: 'chats' };
  if (p.startsWith('/characters')) return { kind: 'create', page: 'characters' };
  if (p.startsWith('/notes')) return { kind: 'create', page: 'notes' };
  if (p.startsWith('/sheets')) return { kind: 'create', page: 'sheets' };
  if (p.startsWith('/creator')) return { kind: 'create', page: 'systems' };
  if (p.startsWith('/maps')) return { kind: 'create', page: 'maps' };
  if (p.startsWith('/calendar')) return { kind: 'home', page: 'calendar' };
  return { kind: 'home', page: 'overview' };
}
/** Só alguns destinos têm painel lateral (Explorar e Conta não). */
export const hasPane = (c: Ctx) => c.kind !== 'market' && c.kind !== 'account';
