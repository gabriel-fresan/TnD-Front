import type { AssetPreset } from './types';

const svgUri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

/** Token redondo/quadrado gerado (sem arquivo): cor + iniciais. */
export function tokenSvg(label: string, color: string, shape: 'circle' | 'square' = 'circle'): string {
  const text = label.trim().slice(0, 2).toUpperCase();
  const body = shape === 'circle'
    ? `<circle cx="48" cy="48" r="42" fill="${color}" stroke="#fff" stroke-width="5"/>`
    : `<rect x="8" y="14" width="80" height="68" rx="10" fill="${color}" stroke="#fff" stroke-width="5"/>`;
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${body}<text x="48" y="58" text-anchor="middle" font-family="Roboto,Arial" font-weight="700" font-size="30" fill="#fff">${text}</text></svg>`);
}

let n = 0;
export const preset = (name: string, color: string, kind: AssetPreset['kind'] = 'token', shape: 'circle' | 'square' = 'circle'): AssetPreset =>
  ({ id: `a-${++n}-${name.toLowerCase().replace(/\W+/g, '')}`, name, kind, uri: tokenSvg(name, color, shape), w: 96, h: 96, gen: { color, shape, text: name.trim().slice(0, 2).toUpperCase() } });

export const assetsD20 = (): AssetPreset[] => [
  preset('Guerreiro', '#1E5AA8'), preset('Mago', '#7B3FA0'), preset('Ladino', '#2E7D4F'), preset('Clérigo', '#B8860B'),
  preset('Goblin', '#6B7A2A'), preset('Esqueleto', '#6E6E6E'), preset('Dragão', '#B3261E'),
  preset('Baú', '#8D5A2B', 'prop', 'square'), preset('Porta', '#6D4C2F', 'prop', 'square'),
];
export const assets2d6 = (): AssetPreset[] => [
  preset('Herói', '#1E5AA8'), preset('Aliado', '#2E7D4F'), preset('Vilão', '#B3261E'), preset('Baú', '#8D5A2B', 'prop', 'square'),
];
