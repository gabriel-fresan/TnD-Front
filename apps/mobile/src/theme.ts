import { MD3DarkTheme, MD3LightTheme, type MD3Theme, useTheme } from 'react-native-paper';
import { accentFor, accentFromColor, resolveColor, schemeFor, type M3Colors } from '@td/theme';

export type AppTheme = MD3Theme & { m3: M3Colors };

const toPaper = (c: M3Colors) => ({
  primary: c.primary, onPrimary: c.onPrimary, primaryContainer: c.primaryContainer, onPrimaryContainer: c.onPrimaryContainer,
  secondary: c.secondary, onSecondary: c.onSecondary, secondaryContainer: c.secondaryContainer, onSecondaryContainer: c.onSecondaryContainer,
  tertiary: c.tertiary, onTertiary: c.onTertiary, tertiaryContainer: c.tertiaryContainer, onTertiaryContainer: c.onTertiaryContainer,
  error: c.error, onError: c.onError, errorContainer: c.errorContainer, onErrorContainer: c.onErrorContainer,
  background: c.background, onBackground: c.onBackground, surface: c.surface, onSurface: c.onSurface,
  surfaceVariant: c.surfaceVariant, onSurfaceVariant: c.onSurfaceVariant, outline: c.outline, outlineVariant: c.outlineVariant,
  inverseSurface: c.inverseSurface, inverseOnSurface: c.inverseOnSurface, inversePrimary: c.inversePrimary,
  elevation: { level0: 'transparent', level1: c.surfaceContainerLow, level2: c.surfaceContainer, level3: c.surfaceContainerHigh, level4: c.surfaceContainerHigh, level5: c.surfaceContainerHighest },
});

/** Tema Paper (M3). `seed` é a cor da mesa (muda a cor do app dentro dela). */
export function buildPaperTheme(dark: boolean, seed?: string): AppTheme {
  const c = schemeFor(seed)[dark ? 'dark' : 'light'];
  const base = dark ? MD3DarkTheme : MD3LightTheme;
  return { ...base, colors: { ...base.colors, ...toPaper(c) }, m3: c };
}
export const lightTheme = buildPaperTheme(false), darkTheme = buildPaperTheme(true);

/** Cores M3 do tema atual + acento por chave (ou cor exata) + resolução de cores de estilo ('m3:papel'/hex). */
export function useM3() {
  const t = useTheme<AppTheme>();
  const dark = t.dark, mode = dark ? 'dark' : 'light';
  return {
    c: t.m3, dark,
    accent: (k: string, custom?: string) => (custom ? accentFromColor(custom, mode) : accentFor(k, mode)),
    resolve: (v?: string) => resolveColor(v, mode) ?? (v?.startsWith('m3:') ? (t.m3 as unknown as Record<string, string>)[v.slice(3)] : v),
  };
}
export const accentOf = (key: string, dark: boolean) => accentFor(key, dark ? 'dark' : 'light');
export const surfaceHigh = (dark: boolean) => schemeFor()[dark ? 'dark' : 'light'].surfaceContainerHighest;
