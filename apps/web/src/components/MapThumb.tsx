import { MapData, normMap } from '@td/core';
import { useM3 } from '../theme';

/** Miniatura de um mapa: enquadra tudo o que há nele. */
export function MapThumb({ data, height = 110 }: { data?: Partial<MapData>; height?: number }) {
  const { c, resolve } = useM3();
  const m = normMap(data);
  const xs: number[] = [], ys: number[] = [];
  m.tokens.forEach((t) => { xs.push(t.x - 24, t.x + 24); ys.push(t.y - 24, t.y + 24); });
  m.walls.forEach((w) => { xs.push(w.from.x, w.to.x); ys.push(w.from.y, w.to.y); });
  m.images.forEach((i) => { xs.push(i.x, i.x + i.w); ys.push(i.y, i.y + i.h); });
  m.strokes.forEach((s) => s.points.forEach((p) => { xs.push(p.x); ys.push(p.y); }));
  if (m.bg.image) { xs.push(0, m.bg.image.w); ys.push(0, m.bg.image.h); }
  const x0 = xs.length ? Math.min(...xs) - 24 : 0, y0 = ys.length ? Math.min(...ys) - 24 : 0, w = xs.length ? Math.max(...xs) + 24 - x0 : 400, h = ys.length ? Math.max(...ys) + 24 - y0 : 200;
  const bg = resolve(m.bg.color) ?? c.surfaceContainerLowest; const line = c.onSurface;
  return (
    <svg viewBox={`${x0} ${y0} ${w} ${h}`} width="100%" height={height} preserveAspectRatio="xMidYMid meet" style={{ background: bg, display: 'block' }} aria-hidden>
      {m.bg.grid !== 'none' && <><defs><pattern id={`g${m.bg.size}`} width={m.bg.size} height={m.bg.size} patternUnits="userSpaceOnUse"><path d={`M ${m.bg.size} 0 L 0 0 0 ${m.bg.size}`} fill="none" stroke={line} strokeOpacity=".12" strokeWidth="1" /></pattern></defs><rect x={x0} y={y0} width={w} height={h} fill={`url(#g${m.bg.size})`} /></>}
      {m.bg.image && <image href={m.bg.image.uri} width={m.bg.image.w} height={m.bg.image.h} preserveAspectRatio="none" />}
      {m.images.map((i) => <image key={i.id} href={i.uri} x={i.x} y={i.y} width={i.w} height={i.h} preserveAspectRatio="none" />)}
      {m.strokes.map((s) => <path key={s.id} d={s.points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')} fill="none" stroke={s.color} strokeWidth={s.width} strokeLinecap="round" />)}
      {m.walls.map((x) => <line key={x.id} x1={x.from.x} y1={x.from.y} x2={x.to.x} y2={x.to.y} stroke={line} strokeWidth="6" strokeLinecap="square" />)}
      {m.tokens.map((t) => t.uri ? <image key={t.id} href={t.uri} x={t.x - (t.size ?? 24) / 2} y={t.y - (t.size ?? 24) / 2} width={t.size ?? 24} height={t.size ?? 24} /> : <circle key={t.id} cx={t.x} cy={t.y} r={(t.size ?? 24) / 2} fill={c.primary} opacity=".85" />)}
    </svg>
  );
}
