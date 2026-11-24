import { describe, expect, it } from 'vitest';
import { applyOps, diffMap } from './map-ops';
import { normMap } from './map-store';

const base = () => normMap({ tokens: [{ id: 't1', x: 10, y: 10, label: 'A', size: 48 }, { id: 't2', x: 50, y: 50 }], walls: [{ id: 'w1', from: { x: 0, y: 0 }, to: { x: 5, y: 5 } }] });
describe('mapa ao vivo: operações', () => {
  it('mover só x/y vira token.move e o outro lado chega no mesmo mapa', () => {
    const a = base(), b = base(); b.tokens[0] = { ...b.tokens[0], x: 99, y: 11 };
    const ops = diffMap(a, b)!; expect(ops).toEqual([{ op: 'token.move', id: 't1', x: 99, y: 11 }]);
    expect(applyOps(a, ops)).toEqual(b);
  });
  it('adicionar, atualizar, remover, paredes, traços e fundo', () => {
    const a = base(), b = base();
    b.tokens = [{ ...b.tokens[0], size: 64, rotation: 30 }, { id: 't3', x: 1, y: 2 }];       // t2 saiu, t3 entrou, t1 mudou
    b.walls = []; b.strokes = [{ id: 's1', color: '#000', width: 3, points: [{ x: 0, y: 0 }, { x: 4, y: 4 }] }];
    b.bg = { ...b.bg, color: '#123456', snap: true };
    const ops = diffMap(a, b)!;
    expect(ops.map((o) => o.op).sort()).toEqual(['bg.set', 'stroke.add', 'token.add', 'token.remove', 'token.update', 'wall.remove']);
    expect(applyOps(a, ops)).toEqual(b);
  });
  it('aplicar é tolerante: mover o que já sumiu e adicionar duplicado não quebram', () => {
    const a = base();
    const r = applyOps(a, [{ op: 'token.move', id: 'nada', x: 1 }, { op: 'token.add', id: 't1', x: 0, y: 0 }, { op: 'token.remove', id: 'nada' }]);
    expect(r).toEqual(a);
  });
  it('diferença enorme pede o mapa inteiro (null)', () => {
    const a = normMap({}), b = normMap({ tokens: Array.from({ length: 300 }, (_, i) => ({ id: `t${i}`, x: i, y: i })) });
    expect(diffMap(a, b)).toBeNull();
  });
});
