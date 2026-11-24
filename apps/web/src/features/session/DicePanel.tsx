import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Box, Button, IconButton, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import Casino from '@mui/icons-material/Casino';
import Add from '@mui/icons-material/Add';
import Remove from '@mui/icons-material/Remove';
import { DICE, useDiceStore, rollShared, parseExpression } from '@td/core';
import { useM3 } from '../../theme';

/** Contorno de cada dado (viewBox 100×100). d100 é o percentil: um círculo. */
const SHAPE: Record<number, React.ReactNode> = {
  4: <polygon points="50,6 95,88 5,88" strokeLinejoin="round" />,
  6: <rect x="12" y="12" width="76" height="76" rx="14" />,
  8: <polygon points="50,4 92,50 50,96 8,50" strokeLinejoin="round" />,
  10: <polygon points="50,4 93,40 50,96 7,40" strokeLinejoin="round" />,
  12: <polygon points="50,4 96,38 78,92 22,92 4,38" strokeLinejoin="round" />,
  20: <polygon points="50,4 92,28 92,72 50,96 8,72 8,28" strokeLinejoin="round" />,
  2: <circle cx="50" cy="50" r="44" />,
  100: <circle cx="50" cy="50" r="44" />,
};
/** Arestas internas que dão a impressão de faces. */
const FACES: Record<number, React.ReactNode> = {
  4: <path d="M50 6 L50 88 M50 54 L5 88 M50 54 L95 88" />,
  6: <path d="M12 12 L30 30 M88 12 L70 30 M12 88 L30 70 M88 88 L70 70 M30 30 H70 V70 H30 Z" />,
  8: <path d="M8 50 H92 M50 4 L30 50 L50 96 M50 4 L70 50 L50 96" />,
  10: <path d="M50 4 L50 96 M7 40 L50 62 L93 40" />,
  12: <path d="M50 30 L76 48 L66 76 L34 76 L24 48 Z M50 4 L50 30 M96 38 L76 48 M78 92 L66 76 M22 92 L34 76 M4 38 L24 48" />,
  20: <path d="M50 4 L92 72 L8 72 Z M8 28 L50 72 L92 28" />,
  2: <circle cx="50" cy="50" r="30" />,
  100: <path d="M50 6 A44 44 0 0 1 50 94 M50 6 A44 44 0 0 0 50 94" />,
};

/** Um dado: forma pela quantidade de faces, com brilho e arestas. O número é atualizado direto no DOM pela simulação. */
function DieSvg({ sides, size, color, ink, label }: { sides: number; size: number; color: string; ink: string; label: (el: SVGTextElement | null) => void }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block', overflow: 'visible', color }} aria-hidden>
      <defs><linearGradient id={`sheen${id}`} x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".42" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".34" /></linearGradient></defs>
      <g fill="currentColor" stroke="currentColor" strokeWidth="2">{SHAPE[sides] ?? SHAPE[20]}</g>
      <g fill={`url(#sheen${id})`} stroke="none">{SHAPE[sides] ?? SHAPE[20]}</g>
      <g fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">{FACES[sides] ?? FACES[20]}</g>
      <text ref={label} x="50" y={sides === 4 ? 72 : 60} textAnchor="middle" fontSize="30" fontWeight="800" fill={ink} stroke="rgba(0,0,0,.35)" strokeWidth=".8" paintOrder="stroke">{sides}</text>
    </svg>
  );
}

interface D { x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; w: number; done: boolean; ft: number }
const TRAY_H = 172;
const sizeFor = (n: number) => (n <= 1 ? 72 : n <= 2 ? 62 : n <= 4 ? 52 : n <= 6 ? 44 : 38);

export function DicePanel({ tableId }: { tableId?: string } = {}) {
  const { c } = useM3();
  const { notation, setNotation, rollNow, history } = useDiceStore();
  const expr = parseExpression(notation), mixed = (expr?.terms.length ?? 0) > 1;
  const diceSides = expr ? expr.terms.flatMap((t) => Array<number>(t.count).fill(t.sides)) : [20];
  const sides = diceSides[0] ?? 20;
  const count = Math.min(10, Math.max(1, diceSides.length));
  const s = sizeFor(count);
  const [phase, setPhase] = useState<'idle' | 'rolling' | 'done'>('idle');
  const [res, setRes] = useState<{ rolls: number[]; total: number; notation: string } | null>(null);
  const [W, setW] = useState(200);
  const tray = useRef<HTMLDivElement>(null);
  const els = useRef<{ die: HTMLDivElement | null; shadow: HTMLDivElement | null; txt: SVGTextElement | null }[]>([]);
  const raf = useRef(0);
  const reduce = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  useLayoutEffect(() => { const el = tray.current; if (!el) return; const ro = new ResizeObserver(() => setW(Math.max(120, el.clientWidth))); ro.observe(el); setW(Math.max(120, el.clientWidth)); return () => ro.disconnect(); }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  /** Desenha um dado na posição (x,y no chão, z de altura, ângulo a). */
  const put = useCallback((i: number, x: number, y: number, z: number, a: number, face: number | string) => {
    const e = els.current[i]; if (!e?.die) return;
    e.die.style.transform = `translate3d(${x - s / 2}px, ${y - s / 2 - z * 0.55}px, 0) rotate(${a}rad) scale(${1 + z / 170})`;
    if (e.shadow) { e.shadow.style.transform = `translate3d(${x - s * 0.42}px, ${y + s * 0.18}px, 0) scale(${Math.max(0.55, 1 - z / 220)})`; e.shadow.style.opacity = String(Math.max(0.12, 0.5 - z / 150)); }
    if (e.txt) e.txt.textContent = String(face);
  }, [s]);

  // parado: dados alinhados no centro da bandeja, mostrando o nº de faces
  useLayoutEffect(() => {
    if (phase !== 'idle') return;
    const cols = Math.max(1, Math.min(count, Math.floor(W / (s + 10)))), rows = Math.ceil(count / cols);
    for (let i = 0; i < count; i++) {
      const col = i % cols, row = Math.floor(i / cols), inRow = row === rows - 1 ? count - row * cols : cols;
      put(i, W / 2 + (col - (inRow - 1) / 2) * (s + 10), TRAY_H / 2 + (row - (rows - 1) / 2) * (s + 10), 0, 0, sides);
    }
  }, [phase, count, sides, W, s, put]);

  const finish = (rolls: number[]) => { setPhase('done'); rolls.forEach((v, i) => { const t = els.current[i]?.txt; if (t) t.textContent = String(v); }); };

  const busy = useRef(false);
  const roll = async () => {
    if (phase === 'rolling' || busy.current) return;
    busy.current = true;
    try { await rollShared(tableId); } finally { busy.current = false; }   // na mesa com servidor, todos veem o mesmo resultado
    const r = useDiceStore.getState().last; if (!r) return;
    setRes({ rolls: r.rolls, total: r.total, notation: r.notation });
    if (reduce) { setPhase('done'); r.rolls.forEach((v, i) => put(i, W / 2 + (i - (count - 1) / 2) * (s + 8), TRAY_H / 2, 0, 0, v)); return; }
    setPhase('rolling');
    const n = r.rolls.length, rad = s / 2;
    const ds: D[] = r.rolls.map((_, i) => ({ x: rad + 4, y: TRAY_H * (0.18 + ((i + 0.5) / n) * 0.64), z: 24 + Math.random() * 36, vx: 360 + Math.random() * 300, vy: (Math.random() - 0.5) * 300, vz: 280 + Math.random() * 240, a: Math.random() * 6.28, w: (Math.random() < 0.5 ? -1 : 1) * (11 + Math.random() * 14), done: false, ft: 0 }));
    let last = performance.now(), acc = 0, t = 0, calm = 0;
    const G = 1500, DT = 1 / 120;
    const step = () => {
      t += DT;
      for (const d of ds) {
        if (d.done) continue;
        d.vz -= G * DT; d.z += d.vz * DT;
        if (d.z <= 0) { d.z = 0; if (d.vz < -70) { d.vz = -d.vz * 0.42; d.vx *= 0.9; d.vy *= 0.9; d.w += (Math.random() - 0.5) * 7; } else d.vz = 0; }
        const ground = d.z <= 0.5, late = t > 3.2 ? 3 : 1;                         // depois de ~3 s o atrito aumenta e tudo para
        const fr = Math.exp(-(ground ? 2.7 * late : 0.18) * DT);
        d.vx *= fr; d.vy *= fr; d.w *= Math.exp(-(ground ? 1.7 * late : 0.1) * DT);
        d.x += d.vx * DT; d.y += d.vy * DT; d.a += d.w * DT;
        if (d.x < rad) { d.x = rad; d.vx = Math.abs(d.vx) * 0.62; d.w += d.vy * 0.012; } else if (d.x > W - rad) { d.x = W - rad; d.vx = -Math.abs(d.vx) * 0.62; d.w -= d.vy * 0.012; }
        if (d.y < rad) { d.y = rad; d.vy = Math.abs(d.vy) * 0.62; d.w -= d.vx * 0.012; } else if (d.y > TRAY_H - rad) { d.y = TRAY_H - rad; d.vy = -Math.abs(d.vy) * 0.62; d.w += d.vx * 0.012; }
      }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {                  // colisão entre dados (perto do chão)
        const p = ds[i], q = ds[j]; if (p.z > rad * 0.8 || q.z > rad * 0.8) continue;
        const dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy) || 0.01, min = s * 0.9;
        if (dist >= min) continue;
        const nx = dx / dist, ny = dy / dist, push = (min - dist) / 2;
        if (!p.done) { p.x -= nx * push; p.y -= ny * push; } if (!q.done) { q.x += nx * push; q.y += ny * push; }
        const vn = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
        if (vn < 0) { const j2 = -(1 + 0.65) * vn / 2; p.vx -= j2 * nx; p.vy -= j2 * ny; q.vx += j2 * nx; q.vy += j2 * ny; p.w -= vn * 0.02; q.w += vn * 0.02; p.done = false; q.done = false; }
      }
      for (const d of ds) if (!d.done && d.z <= 0.5 && Math.hypot(d.vx, d.vy) < 14 && Math.abs(d.w) < 0.9) { d.done = true; d.vx = d.vy = d.w = 0; }
    };
    const frame = (now: number) => {
      acc += Math.min(0.05, (now - last) / 1000); last = now;
      while (acc >= DT) { step(); acc -= DT; }
      const allDone = ds.every((d) => d.done);
      ds.forEach((d, i) => {
        if (d.done) { const target = Math.round(d.a / (2 * Math.PI)) * 2 * Math.PI; d.a += (target - d.a) * 0.22; put(i, d.x, d.y, 0, d.a, r.rolls[i]); }
        else { d.ft += 1; put(i, d.x, d.y, d.z, d.a, d.ft % 5 === 0 ? 1 + Math.floor(Math.random() * sides) : els.current[i]?.txt?.textContent ?? sides); }
      });
      if (allDone) { calm += 1; if (calm > 14) return finish(r.rolls); } else calm = 0;
      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
  };
  const retype = (n: string) => { cancelAnimationFrame(raf.current); setPhase('idle'); setRes(null); setNotation(n); };
  const rolling = phase === 'rolling';
  const crit = phase === 'done' && res && sides === 20 && count === 1 ? (res.total === 20 ? 'ok' : res.total === 1 ? 'bad' : '') : '';

  return (
    <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
      <ToggleButtonGroup exclusive size="small" value={mixed || (expr?.modifier ?? 0) !== 0 ? null : sides} onChange={(_, v) => v && !rolling && retype(`${count}d${v}`)} aria-label="tipo de dado" sx={{ flexWrap: 'wrap', justifyContent: 'center', gap: 0.5, '& .MuiToggleButton-root': { border: '1px solid', borderColor: 'divider', borderRadius: '8px !important', px: 1, py: 0.25, minWidth: 40, textTransform: 'none' } }}>
        {DICE.map((d) => <ToggleButton key={d} value={d} aria-label={`d${d}`} disabled={rolling}>d{d}</ToggleButton>)}
      </ToggleButtonGroup>
      {/* bandeja: todos os dados rolam aqui, com altura, quique, giro e colisão */}
      <Box ref={tray} role="img" aria-label={res && phase === 'done' ? `Resultado: ${res.rolls.join(', ')}` : 'Bandeja de dados'} sx={{ position: 'relative', width: '100%', height: TRAY_H, borderRadius: 3, overflow: 'hidden', bgcolor: c.surfaceContainerLowest, boxShadow: 'inset 0 2px 10px rgba(0,0,0,.45)', backgroundImage: 'radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.06), transparent 70%)' }}>
        {Array.from({ length: count }, (_, i) => (
          <Box key={`${sides}-${count}-${i}`}>
            <Box ref={(el: HTMLDivElement | null) => { (els.current[i] ??= { die: null, shadow: null, txt: null }).shadow = el; }} sx={{ position: 'absolute', left: 0, top: 0, width: s * 0.84, height: s * 0.3, borderRadius: '50%', bgcolor: '#000', filter: 'blur(4px)', opacity: 0.4, pointerEvents: 'none' }} />
            <Box ref={(el: HTMLDivElement | null) => { (els.current[i] ??= { die: null, shadow: null, txt: null }).die = el; }} sx={{ position: 'absolute', left: 0, top: 0, width: s, height: s, willChange: 'transform', filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,.5))' }}>
              <DieSvg sides={diceSides[i] ?? sides} size={s} color={c.primary} ink={c.onPrimary} label={(el) => { (els.current[i] ??= { die: null, shadow: null, txt: null }).txt = el; }} />
            </Box>
          </Box>
        ))}
      </Box>
      <TextField size="small" label="Combinar dados" placeholder="2d6+1d8+d20+3" value={notation} disabled={rolling} onChange={(e) => retype(e.target.value)} error={!expr} helperText={expr ? (mixed ? 'Dados misturados' : 'Digite várias parcelas, ex.: 2d6+1d8+3') : 'Use NdL somados: 2d6+1d8+d20+3 (até 100 dados)'} fullWidth slotProps={{ htmlInput: { 'aria-label': 'combinar dados' } }} />
      {!mixed && <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <IconButton size="small" aria-label="menos um dado" disabled={count <= 1 || rolling} onClick={() => retype(`${count - 1}d${sides}`)}><Remove fontSize="small" /></IconButton>
        <Typography variant="body2" sx={{ minWidth: 64, textAlign: 'center' }}>{count} {count === 1 ? 'dado' : 'dados'}</Typography>
        <IconButton size="small" aria-label="mais um dado" disabled={count >= 10 || rolling} onClick={() => retype(`${count + 1}d${sides}`)}><Add fontSize="small" /></IconButton>
      </Box>}
      <Button variant="contained" disableElevation disabled={rolling || !expr} startIcon={<Casino />} onClick={roll}>Rolar {notation}</Button>
      {/* resultado e somatório ficam embaixo */}
      <Box sx={{ textAlign: 'center', minHeight: 62 }} aria-live="polite">
        {rolling ? <Typography variant="body2" color="text.secondary" sx={{ pt: 2 }}>Rolando…</Typography>
          : phase === 'done' && res ? <>
            <Typography variant="h4" sx={{ fontWeight: 700, lineHeight: 1.1, color: crit === 'ok' ? 'success.main' : crit === 'bad' ? 'error.main' : 'text.primary' }}>{res.total}</Typography>
            <Typography variant="caption" color="text.secondary" display="block">{crit === 'ok' ? 'Crítico! ' : crit === 'bad' ? 'Falha crítica. ' : ''}{res.notation}{res.rolls.length > 1 ? `: ${res.rolls.join(' + ')}` : ''}</Typography>
          </> : <Typography variant="body2" color="text.secondary" sx={{ pt: 2 }}>Pronto para rolar</Typography>}
      </Box>
      {history.length > 1 && <Typography variant="caption" color="text.secondary">Anteriores: {history.slice(phase === 'done' || rolling ? 1 : 0, 7).map((h) => h.total).join(' · ')}</Typography>}
    </Box>
  );
}
