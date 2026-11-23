import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { SHEET_W, SheetItem, SheetLayout, SheetTemplate, groupCols, isFlow, normTemplate, sheetGridTrack, sheetGroupInsets, sheetItemSize } from '@td/core';
import { useM3 } from '../theme';

/**
 * Miniatura leve de uma ficha: desenha só a geometria (caixas, rótulos, formas) em SVG a partir do próprio modelo,
 * sem montar a ficha de verdade (nada de campos, fórmulas, HTML livre nem imagens de fundo). Não guarda nada extra:
 * é recalculada do template, uma vez por template, e só quando entra na tela.
 */
interface R { item: SheetItem; x: number; y: number }
interface Model { w: number; h: number; rects: R[] }
const cache = new WeakMap<SheetTemplate, Model>();

function layout(items: SheetItem[], frame: { x: number; y: number; w: number; scale: number; root?: boolean }, settings: SheetLayout, out: R[]) {
  const flow = isFlow(settings), gap = settings.gap ?? 8;
  const cols = groupCols(settings), track = sheetGridTrack(frame.w, settings);
  let cx = 0, cy = 0, rowH = 0;
  items.forEach((item, n) => {
    let { w, h } = sheetItemSize(item);
    const [top, right, bottom, left] = flow ? item.style?.margin ?? [0, 0, 0, 0] : [0, 0, 0, 0];
    let x = item.x, y = item.y, scale = 1;
    if (settings.layout === 'grid') {
      const col = n % cols, available = Math.max(1, track - left - right);
      if (col === 0 && n > 0) { cy += rowH + gap; rowH = 0; }
      if (frame.root && item.kind === 'group') scale = Math.min(1, available / w);
      w = item.fill ? available : frame.root ? Math.min(w, available) : w;
      h *= scale;
      x = col * (track + gap); y = cy;
      rowH = Math.max(rowH, h + top + bottom);
    } else if (settings.layout === 'column') {
      x = 0; y = cy; cy += h + top + bottom + gap;
    } else if (settings.layout === 'row') {
      const outerW = w + left + right;
      if (settings.wrap && cx && cx + outerW > frame.w) { cx = 0; cy += rowH + gap; rowH = 0; }
      x = cx; y = cy; cx += outerW + gap;
      rowH = Math.max(rowH, h + top + bottom);
    }
    x = frame.x + (x + left) * frame.scale;
    y = frame.y + (y + top) * frame.scale;
    out.push({ item: { ...item, w: w * frame.scale, h: h * frame.scale }, x, y });
    if (item.kind === 'group') {
      const [padTop, padRight, , padLeft] = sheetGroupInsets(item);
      const childScale = frame.scale * scale;
      layout(item.children, { x: x + padLeft * childScale, y: y + (padTop + (item.title ? 28 : 0)) * childScale, w: Math.max(0, w / scale - padLeft - padRight), scale: childScale }, item, out);
    }
  });
}
function build(template: SheetTemplate): Model {
  const hit = cache.get(template); if (hit) return hit;
  const t = normTemplate(template), rects: R[] = [];
  const w = t.style?.page?.w ?? SHEET_W;
  const inset = isFlow(t.style) ? (t.style?.padding ?? 0) + (t.style?.border ?? 0) : 0;
  layout(t.blocks, { x: inset, y: inset, w: w - 2 * inset, scale: 1, root: true }, t.style ?? {}, rects);
  const h = t.style?.page?.h ?? Math.max(120, ...rects.map((r) => r.y + r.item.h)) + 24;
  const m = { w, h, rects: rects.slice(0, 400) };         // limite de segurança para fichas gigantes
  cache.set(template, m); return m;
}
const clip = (s: string, w: number, fs: number) => { const n = Math.max(1, Math.floor(w / (fs * 0.55))); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

const Thumb = memo(function Thumb({ template }: { template: SheetTemplate }) {
  const { c, resolve } = useM3();
  const m = useMemo(() => build(template), [template]);
  const bg = resolve(template.style?.background) ?? c.surfaceContainerLow;
  return (
    <svg viewBox={`0 0 ${m.w} ${m.h}`} width="100%" height="100%" preserveAspectRatio="xMidYMin meet" aria-hidden style={{ display: 'block' }}>
      <rect width={m.w} height={m.h} fill={bg} />
      {m.rects.map(({ item: i, x, y }) => {
        const st = i.style ?? {}, fill = resolve(st.bg), tx = resolve(st.color), r = st.radius ?? 12;
        const rot = st.rotate ? `rotate(${st.rotate} ${x + i.w / 2} ${y + i.h / 2})` : undefined;
        const fs = Math.max(11, Math.min(26, i.h * 0.3));
        switch (i.kind) {
          case 'group': return <rect key={i.id} x={x} y={y} width={i.w} height={i.h} rx={r} fill={fill ?? 'none'} stroke={st.border ? resolve(st.borderColor ?? 'm3:outline') : 'none'} strokeDasharray={st.borderStyle === 'dashed' ? '6 4' : st.borderStyle === 'dotted' ? '1 3' : undefined} strokeWidth={st.border} transform={rot} />;
          case 'heading': return <text key={i.id} x={x} y={y + i.h * 0.75} fontSize={Math.max(14, Math.min(30, i.h * 0.55))} fontWeight="600" fill={tx ?? c.primary} transform={rot}>{clip(i.text, i.w, 20)}</text>;
          case 'text': return <text key={i.id} x={x} y={y + Math.min(i.h, 24) * 0.8} fontSize={Math.min(16, Math.max(11, i.h * 0.35))} fill={tx ?? c.onSurfaceVariant} transform={rot}>{clip(i.text, i.w, 14)}</text>;
          case 'shape': return i.shape === 'ellipse' ? <ellipse key={i.id} cx={x + i.w / 2} cy={y + i.h / 2} rx={i.w / 2} ry={i.h / 2} fill={fill ?? c.secondaryContainer} transform={rot} />
            : i.shape === 'line' ? <rect key={i.id} x={x} y={y + i.h / 2 - 1.5} width={i.w} height={Math.max(2, st.border ?? 3)} fill={fill ?? c.outline} transform={rot} />
            : <rect key={i.id} x={x} y={y} width={i.w} height={i.h} rx={r} fill={fill ?? c.secondaryContainer} transform={rot} />;
          case 'image': return i.uri && i.uri.length < 400_000 ? <image key={i.id} href={i.uri} x={x} y={y} width={i.w} height={i.h} preserveAspectRatio={i.fit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice'} transform={rot} /> : <rect key={i.id} x={x} y={y} width={i.w} height={i.h} rx={r} fill={c.surfaceContainerHighest} transform={rot} />;
          case 'table': return <g key={i.id} transform={rot}><rect x={x} y={y} width={i.w} height={i.h} rx={r} fill={fill ?? c.surfaceContainerHighest} /><text x={x + 10} y={y + 20} fontSize="14" fontWeight="600" fill={tx ?? c.onSurfaceVariant}>{clip(i.label, i.w - 20, 14)}</text>{[0, 1, 2].map((n) => <rect key={n} x={x + 10} y={y + 34 + n * 24} width={Math.max(0, i.w - 20)} height="1.5" fill={c.outlineVariant} />)}</g>;
          case 'html': return <rect key={i.id} x={x} y={y} width={i.w} height={i.h} rx={r} fill={fill ?? c.surfaceContainerHighest} opacity=".6" transform={rot} />;
          default: return <g key={i.id} transform={rot}><rect x={x} y={y} width={i.w} height={i.h} rx={r} fill={fill ?? c.surfaceContainerHighest} stroke={st.border ? resolve(st.borderColor ?? 'm3:outline') : 'none'} strokeWidth={st.border ?? 0} />
            {st.labelPos !== 'hidden' && <text x={x + 10} y={y + 6 + fs * 0.9} fontSize={fs * 0.7} fill={tx ?? c.onSurfaceVariant}>{clip(i.label, i.w - 20, fs * 0.7)}</text>}</g>;
        }
      })}
    </svg>
  );
});

/** Cartão de pré-visualização: monta a miniatura só quando aparece na tela. */
export function SheetThumb({ template, height = 150 }: { template: SheetTemplate; height?: number }) {
  const { c } = useM3();
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current; if (!el || seen) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: '300px' });
    io.observe(el); return () => io.disconnect();
  }, [seen]);
  return <Box ref={ref} sx={{ height, overflow: 'hidden', p: 1, bgcolor: c.surfaceContainerLow, pointerEvents: 'none' }}>{seen && <Thumb template={template} />}</Box>;
}
