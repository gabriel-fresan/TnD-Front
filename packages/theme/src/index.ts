import { argbFromHex, hexFromArgb, Hct, themeFromSourceColor } from '@material/material-color-utilities';

export const SEED = '#6750A4';

/** M3 window size classes. */
export const breakpoints = { compact: 0, medium: 600, expanded: 840 } as const;
export type WindowClass = 'compact' | 'medium' | 'expanded';
export const windowClass = (w: number): WindowClass =>
  w >= breakpoints.expanded ? 'expanded' : w >= breakpoints.medium ? 'medium' : 'compact';

export const shape = { xs: 4, sm: 8, md: 12, lg: 16, xl: 28, full: 999 } as const;
export const spacing = (n: number) => n * 4;

export type M3Role =
  | 'primary' | 'onPrimary' | 'primaryContainer' | 'onPrimaryContainer'
  | 'secondary' | 'onSecondary' | 'secondaryContainer' | 'onSecondaryContainer'
  | 'tertiary' | 'onTertiary' | 'tertiaryContainer' | 'onTertiaryContainer'
  | 'error' | 'onError' | 'errorContainer' | 'onErrorContainer'
  | 'background' | 'onBackground' | 'surface' | 'onSurface'
  | 'surfaceVariant' | 'onSurfaceVariant' | 'outline' | 'outlineVariant'
  | 'inverseSurface' | 'inverseOnSurface' | 'inversePrimary';
export type M3Colors = Record<M3Role, string> & {
  surfaceContainerLowest: string; surfaceContainerLow: string; surfaceContainer: string;
  surfaceContainerHigh: string; surfaceContainerHighest: string;
};

/** Tonal-palette overrides for the surface-container roles (not in the scheme object of this lib version). */
function build(seed: string, dark: boolean): M3Colors {
  const t = themeFromSourceColor(argbFromHex(seed));
  const s = (dark ? t.schemes.dark : t.schemes.light).toJSON() as Record<string, number>;
  const out = {} as Record<string, string>;
  for (const k of Object.keys(s)) out[k] = hexFromArgb(s[k]);
  const n = t.palettes.neutral;
  const tone = (l: number, d: number) => hexFromArgb(n.tone(dark ? d : l));
  out.surfaceContainerLowest = tone(100, 4);
  out.surfaceContainerLow = tone(96, 10);
  out.surfaceContainer = tone(94, 12);
  out.surfaceContainerHigh = tone(92, 17);
  out.surfaceContainerHighest = tone(90, 22);
  return out as unknown as M3Colors;
}

export function createM3Colors(seed = SEED) {
  return { light: build(seed, false), dark: build(seed, true) };
}
export const colors = createM3Colors();

export const typescale = {
  displaySmall: { size: 36, line: 44, weight: '400' },
  headlineMedium: { size: 28, line: 36, weight: '400' },
  headlineSmall: { size: 24, line: 32, weight: '400' },
  titleLarge: { size: 22, line: 28, weight: '400' },
  titleMedium: { size: 16, line: 24, weight: '500' },
  titleSmall: { size: 14, line: 20, weight: '500' },
  bodyLarge: { size: 16, line: 24, weight: '400' },
  bodyMedium: { size: 14, line: 20, weight: '400' },
  bodySmall: { size: 12, line: 16, weight: '400' },
  labelLarge: { size: 14, line: 20, weight: '500' },
  labelMedium: { size: 12, line: 16, weight: '500' },
} as const;

/* ---------- Acentos por entidade (mesas, sistemas, usuários…) ---------- */
import { TonalPalette } from '@material/material-color-utilities';

const HUES = [285, 18, 150, 48, 205, 330, 98, 250];
const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

export interface Accent { container: string; onContainer: string; solid: string; onSolid: string; faint: string; }
/** Cor estável derivada de uma chave (id/nome), em tons M3 harmonizados para claro/escuro. */
export function accentFor(key: string, mode: 'light' | 'dark'): Accent {
  const p = TonalPalette.fromHueAndChroma(HUES[hash(key) % HUES.length], 40);
  const l = mode === 'light';
  return {
    container: hexFromArgb(p.tone(l ? 90 : 30)), onContainer: hexFromArgb(p.tone(l ? 10 : 90)),
    solid: hexFromArgb(p.tone(l ? 40 : 80)), onSolid: hexFromArgb(p.tone(l ? 100 : 20)),
    faint: hexFromArgb(p.tone(l ? 80 : 40)),
  };
}
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

/* ---------- Cores de estilo (ficha, mapa): hex, 'transparent' ou 'm3:<papel>' ---------- */
export const SWATCHES: { v: string; label: string }[] = [
  { v: 'transparent', label: 'Transparente' }, { v: 'm3:surface', label: 'Superfície' }, { v: 'm3:surfaceContainerHighest', label: 'Superfície alta' },
  { v: 'm3:primaryContainer', label: 'Primária' }, { v: 'm3:secondaryContainer', label: 'Secundária' }, { v: 'm3:tertiaryContainer', label: 'Terciária' },
  { v: 'm3:errorContainer', label: 'Erro' }, { v: 'm3:primary', label: 'Primária forte' }, { v: 'm3:outline', label: 'Contorno' }, { v: 'm3:onSurface', label: 'Texto' },
  { v: '#fff8e1', label: 'Pergaminho' }, { v: '#2b2118', label: 'Couro' }, { v: '#000000', label: 'Preto' }, { v: '#ffffff', label: 'Branco' },
];
export function resolveColor(v: string | undefined, mode: 'light' | 'dark'): string | undefined {
  if (!v) return undefined;
  if (v.startsWith('m3:')) return (colors[mode] as unknown as Record<string, string>)[v.slice(3)];
  return v;
}

/* ---------- Tema por mesa: esquema M3 a partir de uma cor ---------- */
const schemeCache = new Map<string, ReturnType<typeof createM3Colors>>();
export function schemeFor(seed?: string) {
  if (!seed) return colors;
  let s = schemeCache.get(seed);
  if (!s) { s = createM3Colors(seed); schemeCache.set(seed, s); }
  return s;
}
export const TABLE_COLORS = ['#6750A4', '#B3261E', '#1E5AA8', '#2E7D4F', '#B26A00', '#006A6A', '#8E4585', '#5D4037'];
/** Acento a partir de uma cor exata (usado para a cor da mesa). */
export function accentFromColor(hex: string, mode: 'light' | 'dark'): Accent {
  const hct = Hct.fromInt(argbFromHex(hex));
  const p = TonalPalette.fromHueAndChroma(hct.hue, Math.max(hct.chroma, 30));
  const l = mode === 'light';
  return { container: hexFromArgb(p.tone(l ? 90 : 30)), onContainer: hexFromArgb(p.tone(l ? 10 : 90)), solid: hexFromArgb(p.tone(l ? 40 : 80)), onSolid: hexFromArgb(p.tone(l ? 100 : 20)), faint: hexFromArgb(p.tone(l ? 80 : 40)) };
}
