import type { MapData } from './types';

/**
 * Mapa ao vivo: o servidor aceita operações incrementais (token.add|move|update|remove, wall.add|remove,
 * image.add|update|remove, stroke.add|remove, bg.set). Aqui: calcular as operações entre duas versões do mapa
 * (para enviar só o que mudou) e aplicar as que chegam dos outros (mesmas regras do servidor).
 */
export type MapOp = { op: string; id?: string } & Record<string, unknown>;
type Item = { id: string } & Record<string, unknown>;
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Limite do servidor por patch; acima disso (ou com muito dado) vale mandar o mapa inteiro. */
export const MAX_OPS = 200;
const MAX_BYTES = 400_000;

function listOps(family: 'token' | 'wall' | 'image' | 'stroke', prev: Item[] = [], next: Item[] = [], verbs: { move?: boolean; update?: boolean }): MapOp[] {
  const out: MapOp[] = [];
  const p = new Map(prev.map((x) => [x.id, x])), n = new Map(next.map((x) => [x.id, x]));
  for (const x of prev) if (!n.has(x.id)) out.push({ op: `${family}.remove`, id: x.id });
  for (const x of next) {
    const old = p.get(x.id);
    if (!old) { out.push({ op: `${family}.add`, ...x }); continue; }
    if (same(old, x)) continue;
    if (verbs.update) {
      const changed: Record<string, unknown> = {};
      for (const k of new Set([...Object.keys(old), ...Object.keys(x)])) if (k !== 'id' && !same(old[k], x[k])) changed[k] = x[k] === undefined ? null : x[k];
      const keys = Object.keys(changed);
      out.push(verbs.move && keys.every((k) => k === 'x' || k === 'y') ? { op: `${family}.move`, id: x.id, ...changed } : { op: `${family}.update`, id: x.id, ...changed });
    } else { out.push({ op: `${family}.remove`, id: x.id }, { op: `${family}.add`, ...x }); }   // paredes e traços: trocar = tirar e pôr de novo
  }
  return out;
}
/** Operações que levam `prev` a `next`. `null` = diferença grande demais (mande o mapa inteiro). */
export function diffMap(prev: MapData, next: MapData): MapOp[] | null {
  const ops: MapOp[] = [
    ...listOps('token', prev.tokens as never, next.tokens as never, { move: true, update: true }),
    ...listOps('wall', prev.walls as never, next.walls as never, {}),
    ...listOps('image', prev.images as never, next.images as never, { update: true }),
    ...listOps('stroke', prev.strokes as never, next.strokes as never, {}),
  ];
  if (!same(prev.bg, next.bg)) { const bg: Record<string, unknown> = {}; for (const k of new Set([...Object.keys(prev.bg), ...Object.keys(next.bg)])) if (!same((prev.bg as never)[k], (next.bg as never)[k])) bg[k] = (next.bg as never)[k] === undefined ? null : (next.bg as never)[k]; ops.push({ op: 'bg.set', ...bg }); }
  if (ops.length > MAX_OPS || JSON.stringify(ops).length > MAX_BYTES) return null;
  return ops;
}

const FAMILIES: Record<string, 'tokens' | 'walls' | 'images' | 'strokes'> = { token: 'tokens', wall: 'walls', image: 'images', stroke: 'strokes' };
/** Aplica operações vindas do servidor (mover/atualizar/remover o que já não existe é ignorado). */
export function applyOps(map: MapData, ops: MapOp[]): MapData {
  const m: MapData = JSON.parse(JSON.stringify(map));
  for (const o of ops) {
    const { op, ...body } = o as MapOp & Record<string, unknown>;
    if (op === 'bg.set') { for (const [k, v] of Object.entries(body)) { if (v === null) delete (m.bg as never as Record<string, unknown>)[k]; else (m.bg as never as Record<string, unknown>)[k] = v; } continue; }
    const [family, verb] = op.split('.'); const list = FAMILIES[family] as 'tokens'; if (!list) continue;
    const arr = m[list] as unknown as Item[], id = String(body.id ?? ''), at = arr.findIndex((x) => x.id === id);
    if (verb === 'add') { if (at < 0) arr.push({ ...body, id } as Item); }
    else if (verb === 'remove') { if (at >= 0) arr.splice(at, 1); }
    else if (at >= 0) { for (const [k, v] of Object.entries(body)) { if (k === 'id') continue; if (v === null) delete arr[at][k]; else arr[at][k] = v; } }
  }
  return m;
}
