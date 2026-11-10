import { useSearchParams } from 'react-router-dom';
import { useApp } from '@td/core';

export function useMe() {
  const meId = useApp((s) => s.meId);
  const users = useApp((s) => s.users);
  return { meId, users, me: users.find((u) => u.id === meId)! };
}
/** `?new=1` na URL abre o diálogo "novo" da página (usado pelo FAB do rail). */
export function useNewParam(): [boolean, (v: boolean) => void] {
  const [sp, setSp] = useSearchParams();
  const open = sp.get('new') === '1';
  return [open, (v) => { const n = new URLSearchParams(sp); if (v) n.set('new', '1'); else n.delete('new'); setSp(n, { replace: true }); }];
}
