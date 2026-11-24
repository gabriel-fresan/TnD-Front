import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { Button, Chip, HelperText, IconButton, Surface, Text, TextInput, useTheme } from 'react-native-paper';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { DICE, useDiceStore, rollShared, parseExpression } from '@td/core';

/** Contorno de cada dado (viewBox 100×100); d100 é o percentil (círculo). */
const shapeOf = (sides: number, p: { fill?: string; stroke?: string; strokeWidth?: number }) => {
  switch (sides) {
    case 4: return <Polygon points="50,6 95,88 5,88" strokeLinejoin="round" {...p} />;
    case 6: return <Rect x={12} y={12} width={76} height={76} rx={14} {...p} />;
    case 8: return <Polygon points="50,4 92,50 50,96 8,50" strokeLinejoin="round" {...p} />;
    case 10: return <Polygon points="50,4 93,40 50,96 7,40" strokeLinejoin="round" {...p} />;
    case 12: return <Polygon points="50,4 96,38 78,92 22,92 4,38" strokeLinejoin="round" {...p} />;
    case 2: case 100: return <Circle cx={50} cy={50} r={44} {...p} />;
    default: return <Polygon points="50,4 92,28 92,72 50,96 8,72 8,28" strokeLinejoin="round" {...p} />;
  }
};
const FACES: Record<number, string> = {
  4: 'M50 6 L50 88 M50 54 L5 88 M50 54 L95 88', 6: 'M12 12 L30 30 M88 12 L70 30 M12 88 L30 70 M88 88 L70 70 M30 30 H70 V70 H30 Z',
  8: 'M8 50 H92 M50 4 L30 50 L50 96 M50 4 L70 50 L50 96', 10: 'M50 4 L50 96 M7 40 L50 62 L93 40',
  12: 'M50 30 L76 48 L66 76 L34 76 L24 48 Z M50 4 L50 30 M96 38 L76 48 M78 92 L66 76 M22 92 L34 76 M4 38 L24 48',
  20: 'M50 4 L92 72 L8 72 Z M8 28 L50 72 L92 28', 2: 'M50 20 A30 30 0 1 1 50 80 A30 30 0 1 1 50 20', 100: 'M50 6 A44 44 0 0 1 50 94 M50 6 A44 44 0 0 0 50 94',
};

interface D { x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; w: number; done: boolean; face: number | string }
const W = 216, H = 160;
const sizeFor = (n: number) => (n <= 1 ? 68 : n <= 2 ? 58 : n <= 4 ? 48 : n <= 6 ? 41 : 35);

/** Dados com física: arremesso, altura, quique, giro, atrito e colisão. Todos aparecem na bandeja; o total fica embaixo. */
export function DicePanel({ tableId }: { tableId?: string } = {}) {
  const t = useTheme();
  const { notation, setNotation, rollNow, history } = useDiceStore();
  const expr = parseExpression(notation), mixed = (expr?.terms.length ?? 0) > 1;
  const diceSides = expr ? expr.terms.flatMap((x) => Array<number>(x.count).fill(x.sides)) : [20];
  const sides = diceSides[0] ?? 20;
  const count = Math.min(10, Math.max(1, diceSides.length));
  const s = sizeFor(count);
  const [phase, setPhase] = useState<'idle' | 'rolling' | 'done'>('idle');
  const [res, setRes] = useState<{ rolls: number[]; total: number; notation: string } | null>(null);
  const [, setTick] = useState(0);
  const ds = useRef<D[]>([]);
  const raf = useRef(0);
  const [reduce, setReduce] = useState(false);
  useEffect(() => { void AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => undefined); return () => cancelAnimationFrame(raf.current); }, []);

  const rest = (vals?: number[]): D[] => {
    const cols = Math.max(1, Math.min(count, Math.floor(W / (s + 10)))), rows = Math.ceil(count / cols);
    return Array.from({ length: count }, (_, i) => {
      const col = i % cols, row = Math.floor(i / cols), inRow = row === rows - 1 ? count - row * cols : cols;
      return { x: W / 2 + (col - (inRow - 1) / 2) * (s + 10), y: H / 2 + (row - (rows - 1) / 2) * (s + 10), z: 0, vx: 0, vy: 0, vz: 0, a: 0, w: 0, done: true, face: vals?.[i] ?? sides };
    });
  };
  if (phase !== 'rolling' && ds.current.length !== count) ds.current = rest(phase === 'done' ? res?.rolls : undefined);

  const retype = (n: string) => { cancelAnimationFrame(raf.current); setPhase('idle'); setRes(null); setNotation(n); ds.current = []; setTick((x) => x + 1); };
  const busy = useRef(false);
  const roll = async () => {
    if (phase === 'rolling' || busy.current) return;
    busy.current = true;
    try { await rollShared(tableId); } finally { busy.current = false; }   // na mesa com servidor, todos veem o mesmo resultado
    const r = useDiceStore.getState().last; if (!r) return;
    setRes({ rolls: r.rolls, total: r.total, notation: r.notation });
    if (reduce) { ds.current = rest(r.rolls); setPhase('done'); return; }
    setPhase('rolling');
    const n = r.rolls.length, rad = s / 2;
    const list: D[] = r.rolls.map((_, i) => ({ x: rad + 4, y: H * (0.18 + ((i + 0.5) / n) * 0.64), z: 24 + Math.random() * 36, vx: 360 + Math.random() * 300, vy: (Math.random() - 0.5) * 300, vz: 280 + Math.random() * 240, a: Math.random() * 6.28, w: (Math.random() < 0.5 ? -1 : 1) * (11 + Math.random() * 14), done: false, face: sides }));
    ds.current = list;
    let last = Date.now(), acc = 0, tt = 0, calm = 0, fr = 0;
    const G = 1500, DT = 1 / 120;
    const step = () => {
      tt += DT;
      for (const d of list) {
        if (d.done) continue;
        d.vz -= G * DT; d.z += d.vz * DT;
        if (d.z <= 0) { d.z = 0; if (d.vz < -70) { d.vz = -d.vz * 0.42; d.vx *= 0.9; d.vy *= 0.9; d.w += (Math.random() - 0.5) * 7; } else d.vz = 0; }
        const ground = d.z <= 0.5, late = tt > 3.2 ? 3 : 1;
        const f = Math.exp(-(ground ? 2.7 * late : 0.18) * DT);
        d.vx *= f; d.vy *= f; d.w *= Math.exp(-(ground ? 1.7 * late : 0.1) * DT);
        d.x += d.vx * DT; d.y += d.vy * DT; d.a += d.w * DT;
        if (d.x < rad) { d.x = rad; d.vx = Math.abs(d.vx) * 0.62; d.w += d.vy * 0.012; } else if (d.x > W - rad) { d.x = W - rad; d.vx = -Math.abs(d.vx) * 0.62; d.w -= d.vy * 0.012; }
        if (d.y < rad) { d.y = rad; d.vy = Math.abs(d.vy) * 0.62; d.w -= d.vx * 0.012; } else if (d.y > H - rad) { d.y = H - rad; d.vy = -Math.abs(d.vy) * 0.62; d.w += d.vx * 0.012; }
      }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const p = list[i], q = list[j]; if (p.z > rad * 0.8 || q.z > rad * 0.8) continue;
        const dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy) || 0.01, min = s * 0.9;
        if (dist >= min) continue;
        const nx = dx / dist, ny = dy / dist, push = (min - dist) / 2;
        if (!p.done) { p.x -= nx * push; p.y -= ny * push; } if (!q.done) { q.x += nx * push; q.y += ny * push; }
        const vn = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
        if (vn < 0) { const j2 = -(1 + 0.65) * vn / 2; p.vx -= j2 * nx; p.vy -= j2 * ny; q.vx += j2 * nx; q.vy += j2 * ny; p.w -= vn * 0.02; q.w += vn * 0.02; p.done = false; q.done = false; }
      }
      for (const d of list) if (!d.done && d.z <= 0.5 && Math.hypot(d.vx, d.vy) < 14 && Math.abs(d.w) < 0.9) { d.done = true; d.vx = d.vy = d.w = 0; }
    };
    const frame = () => {
      const now = Date.now(); acc += Math.min(0.05, (now - last) / 1000); last = now; fr++;
      while (acc >= DT) { step(); acc -= DT; }
      list.forEach((d, i) => {
        if (d.done) { d.a += (Math.round(d.a / (2 * Math.PI)) * 2 * Math.PI - d.a) * 0.22; d.face = r.rolls[i]; }
        else if (fr % 5 === 0) d.face = 1 + Math.floor(Math.random() * sides);
      });
      setTick((x) => x + 1);
      if (list.every((d) => d.done)) { calm += 1; if (calm > 14) { setPhase('done'); return; } } else calm = 0;
      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
  };
  const rolling = phase === 'rolling';
  const crit = phase === 'done' && res && sides === 20 && count === 1 ? (res.total === 20 ? 'ok' : res.total === 1 ? 'bad' : '') : '';
  const ink = t.colors.onPrimary;

  return (
    <Surface elevation={2} style={{ padding: 12, borderRadius: 16, alignItems: 'center', gap: 8, width: W + 24 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 }}>
        {DICE.map((d) => <Chip key={d} compact selected={!mixed && !(expr?.modifier) && sides === d} showSelectedCheck={false} disabled={rolling} onPress={() => retype(`${count}d${d}`)} accessibilityLabel={`d${d}`}>d{d}</Chip>)}
      </View>
      <View accessibilityLabel={res && phase === 'done' ? `Resultado: ${res.rolls.join(', ')}` : 'Bandeja de dados'} style={{ width: W, height: H, borderRadius: 14, overflow: 'hidden', backgroundColor: t.colors.surfaceVariant }}>
        <Svg width={W} height={H}>
          <Defs><LinearGradient id="sheen" x1="0" y1="0" x2="0.4" y2="1"><Stop offset="0" stopColor="#fff" stopOpacity={0.42} /><Stop offset="0.55" stopColor="#fff" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.34} /></LinearGradient></Defs>
          {ds.current.map((d, i) => (
            <G key={`${sides}-${count}-${i}`}>
              <Ellipse cx={d.x} cy={d.y + s * 0.34} rx={(s * 0.42) * Math.max(0.55, 1 - d.z / 220)} ry={s * 0.14} fill="#000" opacity={Math.max(0.12, 0.45 - d.z / 150)} />
              <G transform={`translate(${d.x},${d.y - d.z * 0.55}) rotate(${(d.a * 180) / Math.PI}) scale(${(s / 100) * (1 + d.z / 170)}) translate(-50,-50)`}>
                {shapeOf(diceSides[i] ?? sides, { fill: t.colors.primary, stroke: t.colors.primary, strokeWidth: 2 })}
                {shapeOf(diceSides[i] ?? sides, { fill: 'url(#sheen)' })}
                <Path d={FACES[diceSides[i] ?? sides] ?? FACES[20]} fill="none" stroke="#fff" strokeOpacity={0.4} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
                <SvgText x={50} y={sides === 4 ? 72 : 60} textAnchor="middle" fontSize={30} fontWeight="bold" fill={ink} stroke="rgba(0,0,0,.35)" strokeWidth={0.8}>{String(d.face)}</SvgText>
              </G>
            </G>
          ))}
        </Svg>
      </View>
      <TextInput mode="outlined" dense label="Combinar dados" placeholder="2d6+1d8+d20+3" autoCapitalize="none" value={notation} disabled={rolling} error={!expr} onChangeText={(v) => retype(v)} style={{ alignSelf: 'stretch' }} />
      {!expr && <HelperText type="error" visible>Use NdL somados: 2d6+1d8+d20+3 (até 100 dados)</HelperText>}
      {!mixed && <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="minus" size={18} accessibilityLabel="menos um dado" disabled={count <= 1 || rolling} onPress={() => retype(`${count - 1}d${sides}`)} style={{ margin: 0 }} />
        <Text variant="bodyMedium" style={{ minWidth: 70, textAlign: 'center' }}>{count} {count === 1 ? 'dado' : 'dados'}</Text>
        <IconButton icon="plus" size={18} accessibilityLabel="mais um dado" disabled={count >= 10 || rolling} onPress={() => retype(`${count + 1}d${sides}`)} style={{ margin: 0 }} />
      </View>}
      <Button mode="contained" icon="dice-multiple" disabled={rolling || !expr} onPress={roll}>Rolar {notation}</Button>
      <View style={{ alignItems: 'center', minHeight: 58, justifyContent: 'center' }} accessibilityLiveRegion="polite">
        {rolling ? <Text variant="bodyMedium" style={{ opacity: 0.7 }}>Rolando…</Text>
          : phase === 'done' && res ? <>
            <Text variant="headlineMedium" style={{ fontWeight: '700', color: crit === 'ok' ? '#2E7D32' : crit === 'bad' ? t.colors.error : t.colors.onSurface }}>{res.total}</Text>
            <Text variant="labelSmall" style={{ opacity: 0.7 }}>{crit === 'ok' ? 'Crítico! ' : crit === 'bad' ? 'Falha crítica. ' : ''}{res.notation}{res.rolls.length > 1 ? `: ${res.rolls.join(' + ')}` : ''}</Text>
          </> : <Text variant="bodyMedium" style={{ opacity: 0.7 }}>Pronto para rolar</Text>}
      </View>
      {history.length > 1 && <Text variant="labelSmall" style={{ opacity: 0.7 }}>Anteriores: {history.slice(phase === 'done' || rolling ? 1 : 0, 7).map((h) => h.total).join(' · ')}</Text>}
    </Surface>
  );
}
