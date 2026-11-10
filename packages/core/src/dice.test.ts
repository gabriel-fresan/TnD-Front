import { describe, expect, it } from 'vitest';
import { parseNotation, roll } from './dice';

describe('dice', () => {
  it('parses notation', () => {
    expect(parseNotation('d20')).toEqual({ count: 1, sides: 20, modifier: 0 });
    expect(parseNotation('2d6+3')).toEqual({ count: 2, sides: 6, modifier: 3 });
    expect(parseNotation('1d8 - 1')).toEqual({ count: 1, sides: 8, modifier: -1 });
    expect(parseNotation('abc')).toBeNull();
    expect(parseNotation('0d6')).toBeNull();
  });
  it('rolls within range with deterministic rng', () => {
    expect(roll('d20', () => 0).total).toBe(1);
    expect(roll('d20', () => 0.999).total).toBe(20);
    expect(roll('2d6+3', () => 0.5).total).toBe(4 + 4 + 3);
  });
  it('throws on invalid input', () => {
    expect(() => roll('nope')).toThrow();
  });
});

import { parseExpression } from './dice';
describe('expressões mistas', () => {
  it('aceita várias parcelas e modificadores', () => {
    expect(parseExpression('2d6+1d8+d20+3')).toEqual({ terms: [{ count: 2, sides: 6 }, { count: 1, sides: 8 }, { count: 1, sides: 20 }], modifier: 3 });
    expect(parseExpression('d2+d4-1')?.modifier).toBe(-1);
    expect(parseExpression('2d6-1d4')).toBeNull();
    expect(parseExpression('5')).toBeNull();
    expect(parseExpression('101d6')).toBeNull();
  });
  it('rola cada parcela', () => {
    const r = roll('2d6+d20+1', () => 0.5);
    expect(r.rolls).toEqual([4, 4, 11]); expect(r.total).toBe(20); expect(r.terms?.length).toBe(2);
  });
});
