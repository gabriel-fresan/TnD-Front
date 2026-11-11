/**
 * Fórmulas dos campos calculados. Só matemática, sem eval: números, chaves de campos, + - * / % ^, comparações, && || !, ?: e funções.
 * Ex.: floor((for - 10) / 2) · mod_for + (prof_atletismo ? bonus : 0) · max(1, nivel / 2)
 * Caixas de marcar valem 1/0 e campos vazios valem 0.
 */
type Tok = { t: 'n'; v: number } | { t: 'id'; v: string } | { t: 'op'; v: string };
const FN: Record<string, (...a: number[]) => number> = {
  floor: Math.floor, ceil: Math.ceil, round: Math.round, trunc: Math.trunc, abs: Math.abs, sqrt: Math.sqrt,
  min: Math.min, max: Math.max, sum: (...a) => a.reduce((x, y) => x + y, 0), mod: (a, b) => ((a % b) + b) % b,
  clamp: (x, lo, hi) => Math.min(hi, Math.max(lo, x)), if: (c, a, b) => (c ? a : b), avg: (...a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0),
};
function lex(src: string): Tok[] {
  const out: Tok[] = []; let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    const num = /^\d+(\.\d+)?|^\.\d+/.exec(src.slice(i));
    if (num) { out.push({ t: 'n', v: Number(num[0]) }); i += num[0].length; continue; }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
    if (id) { out.push({ t: 'id', v: id[0] }); i += id[0].length; continue; }
    const op = /^(<=|>=|==|!=|&&|\|\||[-+*/%^<>!?:(),])/.exec(src.slice(i));
    if (!op) throw new Error(`Caractere inesperado: ${ch}`);
    out.push({ t: 'op', v: op[0] }); i += op[0].length;
  }
  return out;
}
type Node = { k: 'n'; v: number } | { k: 'v'; name: string } | { k: 'u'; op: string; a: Node } | { k: 'b'; op: string; a: Node; b: Node } | { k: 'c'; c: Node; a: Node; b: Node } | { k: 'f'; name: string; args: Node[] };
const PREC: Record<string, number> = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6, '^': 8 };

export function parseFormula(src: string): Node {
  const toks = lex(src); let p = 0;
  const peek = () => toks[p], eat = (v?: string) => { const t = toks[p++]; if (v && (!t || String(t.v) !== v)) throw new Error(`Esperava "${v}"`); return t; };
  const primary = (): Node => {
    const t = eat();
    if (!t) throw new Error('Expressão incompleta');
    if (t.t === 'n') return { k: 'n', v: t.v };
    if (t.t === 'id') {
      if (peek()?.v === '(' && peek()?.t === 'op') { eat('('); const args: Node[] = []; if (peek()?.v !== ')') { do args.push(ternary()); while (peek()?.v === ',' && eat(',')); } eat(')'); if (!FN[t.v]) throw new Error(`Função desconhecida: ${t.v}`); return { k: 'f', name: t.v, args }; }
      return { k: 'v', name: t.v };
    }
    if (t.v === '(') { const e = ternary(); eat(')'); return e; }
    if (t.v === '-' || t.v === '+' || t.v === '!') return { k: 'u', op: String(t.v), a: binary(7) };
    throw new Error(`Inesperado: ${t.v}`);
  };
  const binary = (min: number): Node => {
    let left = primary();
    for (;;) {
      const t = peek(); const op = t && t.t === 'op' ? String(t.v) : ''; const pr = op ? PREC[op] : undefined;
      if (!pr || pr < min) return left;
      eat(); left = { k: 'b', op, a: left, b: binary(op === '^' ? pr : pr + 1) };
    }
  };
  const ternary = (): Node => { const c = binary(1); if (peek()?.v === '?') { eat('?'); const a = ternary(); eat(':'); const b = ternary(); return { k: 'c', c, a, b }; } return c; };
  const n = ternary(); if (p < toks.length) throw new Error(`Sobrou "${toks[p].v}"`);
  return n;
}
const num = (v: unknown) => (typeof v === 'number' ? (Number.isFinite(v) ? v : 0) : typeof v === 'boolean' ? (v ? 1 : 0) : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : 0);
function run(n: Node, get: (k: string) => number): number {
  switch (n.k) {
    case 'n': return n.v;
    case 'v': return get(n.name);
    case 'u': { const a = run(n.a, get); return n.op === '-' ? -a : n.op === '!' ? +!a : a; }
    case 'c': return run(n.c, get) ? run(n.a, get) : run(n.b, get);
    case 'f': return FN[n.name](...n.args.map((x) => run(x, get)));
    case 'b': {
      const a = run(n.a, get), b = run(n.b, get);
      switch (n.op) { case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return b === 0 ? 0 : a / b; case '%': return b === 0 ? 0 : a % b; case '^': return Math.pow(a, b);
        case '<': return +(a < b); case '<=': return +(a <= b); case '>': return +(a > b); case '>=': return +(a >= b); case '==': return +(a === b); case '!=': return +(a !== b); case '&&': return +(!!a && !!b); default: return +(!!a || !!b); }
    }
  }
}
/** Valida a expressão (devolve a mensagem de erro ou null). */
export function checkFormula(src: string): string | null { try { parseFormula(src); return null; } catch (e) { return (e as Error).message; } }
/** Calcula uma expressão com os valores dados (valor ausente = 0). */
export function evalFormula(src: string, values: Record<string, unknown>): number {
  try { const g = (k: string) => num(values[k]); return run(parseFormula(src), g); } catch { return NaN; }
}
/** Formata o resultado de uma fórmula. */
export function formatNumber(n: number, format?: 'signed' | 'int' | 'dec1'): string {
  if (!Number.isFinite(n)) return '—';
  const v = format === 'dec1' ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100;
  return format === 'signed' && v >= 0 ? `+${v}` : String(v);
}
/** Preenche os campos calculados (recursivo, com proteção contra ciclos). `formulas`: chave → expressão. */
export function computeValues<T extends Record<string, unknown>>(formulas: Record<string, string>, values: T): T & Record<string, unknown> {
  const out: Record<string, unknown> = { ...values }; const state = new Map<string, number>(); const stack = new Set<string>();
  const get = (k: string): number => {
    if (!(k in formulas)) return num(values[k]);
    if (state.has(k)) return state.get(k)!;
    if (stack.has(k)) return 0;                      // ciclo
    stack.add(k); let ast: Node | null = null; try { ast = parseFormula(formulas[k]); } catch { /* fórmula inválida */ }
    const v = ast ? run(ast, get) : NaN; stack.delete(k); state.set(k, v); return Number.isFinite(v) ? v : 0;
  };
  for (const k of Object.keys(formulas)) { get(k); out[k] = state.get(k); }
  return out as T & Record<string, unknown>;
}
