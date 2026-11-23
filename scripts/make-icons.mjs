// Gera os ícones do app (mesmo desenho do favicon da landing: hexágono roxo com triângulo) em PNG, sem dependências além do pngjs.
import { PNG } from 'pngjs'; import { mkdirSync, writeFileSync } from 'node:fs';

const PURPLE = [103, 80, 164], HEXFULL = [133, 109, 200], WHITE = [255, 255, 255];
const hex = [[50, 4], [93, 27], [93, 73], [50, 96], [7, 73], [7, 27]], tri = [[50, 18], [80, 66], [20, 66]];
const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const segD = (x, y, a, b) => { const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l)); return Math.hypot(x - (a[0] + t * (b[0] - a[0])), y - (a[1] + t * (b[1] - a[1]))); };
const onTri = (x, y) => tri.some((a, i) => segD(x, y, a, tri[(i + 1) % 3]) <= 3);   // contorno de 6 (de 100) → 3 de cada lado

/** `full`: fundo roxo até as bordas (maskable/iOS); `scale`: tamanho do desenho dentro do ícone. */
function render(size, { full = false, scale = 1 } = {}) {
  const png = new PNG({ width: size, height: size }), SS = 4;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const X = ((px + (sx + .5) / SS) / size - .5) / scale * 100 + 50, Y = ((py + (sy + .5) / SS) / size - .5) / scale * 100 + 50;
      let col = null;
      if (inPoly(X, Y, hex)) col = onTri(X, Y) ? WHITE : full ? HEXFULL : PURPLE; else if (full) col = PURPLE;
      if (col) { r += col[0]; g += col[1]; b += col[2]; a++; }
    }
    const i = (py * size + px) * 4, n = SS * SS; png.data[i] = a ? r / a : 0; png.data[i + 1] = a ? g / a : 0; png.data[i + 2] = a ? b / a : 0; png.data[i + 3] = Math.round((a / n) * 255);
  }
  return PNG.sync.write(png);
}
const dir = 'apps/web/public/icons'; mkdirSync(dir, { recursive: true });
const out = { 'icon-192.png': render(192, { scale: .96 }), 'icon-512.png': render(512, { scale: .96 }), 'maskable-512.png': render(512, { full: true, scale: .66 }), 'apple-touch-icon.png': render(180, { full: true, scale: .7 }), 'favicon-32.png': render(32, { scale: 1 }) };
for (const [n, d] of Object.entries(out)) writeFileSync(`${dir}/${n}`, d);
console.log('ícones:', Object.keys(out).join(', '));
