import type { DiceRoll, DieSides } from './types';

export const DICE: DieSides[] = [2, 4, 6, 8, 10, 12, 20, 100];
export type Rng = () => number;

export interface Notation { count: number; sides: number; modifier: number; }

/** Parses "d20", "2d6", "2d6+3", "1d8-1". Returns null when invalid. */
export function parseNotation(input: string): Notation | null {
  const m = /^\s*(\d*)\s*d\s*(\d+)\s*(?:([+-])\s*(\d+))?\s*$/i.exec(input);
  if (!m) return null;
  const count = m[1] ? parseInt(m[1], 10) : 1;
  const sides = parseInt(m[2], 10);
  const modifier = m[3] ? (m[3] === '-' ? -1 : 1) * parseInt(m[4], 10) : 0;
  if (count < 1 || count > 100 || sides < 2 || sides > 1000) return null;
  return { count, sides, modifier };
}

export interface Expression { terms: { count: number; sides: number }[]; modifier: number }
/** Várias parcelas somadas: "2d6+1d8+d20+3", "d2+d4-1". Dado só soma (como no servidor); número solto soma ou subtrai. Até 10 parcelas e 100 dados. */
export function parseExpression(input: string): Expression | null {
  const src = input.replace(/\s+/g, '').toLowerCase(); if (!src) return null;
  const parts = src.match(/[+-]?[^+-]+/g); if (!parts || parts.join('') !== src || parts.length > 10) return null;
  const terms: Expression['terms'] = []; let modifier = 0, dice = 0;
  for (const p of parts) {
    const sign = p.startsWith('-') ? -1 : 1, body = p.replace(/^[+-]/, '');
    if (/^\d+$/.test(body)) { modifier += sign * parseInt(body, 10); continue; }
    const m = /^(\d*)d(\d+)$/.exec(body); if (!m || sign < 0) return null;
    const count = m[1] ? parseInt(m[1], 10) : 1, sides = parseInt(m[2], 10);
    if (count < 1 || sides < 2 || sides > 1000) return null;
    dice += count; terms.push({ count, sides });
  }
  if (!terms.length || dice > 100 || Math.abs(modifier) > 1_000_000) return null;
  return { terms, modifier };
}

export function rollDie(sides: number, rng: Rng = Math.random): number {
  return Math.floor(rng() * sides) + 1;
}

export function roll(notation: string, rng: Rng = Math.random): DiceRoll {
  const x = parseExpression(notation);
  if (!x) throw new Error(`Invalid dice notation: ${notation}`);
  const terms = x.terms.map((t) => ({ ...t, rolls: Array.from({ length: t.count }, () => rollDie(t.sides, rng)) }));
  const rolls = terms.flatMap((t) => t.rolls);
  return {
    id: Math.random().toString(36).slice(2), notation: notation.trim().replace(/\s+/g, ''),
    rolls, ...(terms.length > 1 ? { terms } : {}), modifier: x.modifier, total: rolls.reduce((a, b) => a + b, 0) + x.modifier, at: Date.now(),
  };
}
