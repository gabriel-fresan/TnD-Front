import { createTheme, useTheme } from '@mui/material/styles';
import { accentFor, accentFromColor, resolveColor, schemeFor, shape, typescale as t, type M3Colors } from '@td/theme';

const ts = (k: keyof typeof t) => ({ fontSize: t[k].size, lineHeight: `${t[k].line}px`, fontWeight: Number(t[k].weight) });

declare module '@mui/material/styles' { interface Theme { m3: M3Colors } interface ThemeOptions { m3?: M3Colors } }

/** Tema M3. `seed` troca a cor do app (cada mesa pode ter a sua); `density` muda o espaçamento. */
export function buildTheme(mode: 'light' | 'dark', seed?: string, density: 'comfortable' | 'compact' = 'comfortable') {
  const c = schemeFor(seed)[mode];
  return createTheme({
    m3: c,
    spacing: density === 'compact' ? 6.5 : 8,
    palette: {
      mode,
      primary: { main: c.primary, contrastText: c.onPrimary, light: c.primaryContainer, dark: c.onPrimaryContainer },
      secondary: { main: c.secondary, contrastText: c.onSecondary, light: c.secondaryContainer, dark: c.onSecondaryContainer },
      error: { main: c.error, contrastText: c.onError, light: c.errorContainer, dark: c.onErrorContainer },
      background: { default: c.surface, paper: mode === 'light' ? c.surfaceContainerLowest : c.surfaceContainerHigh },
      text: { primary: c.onSurface, secondary: c.onSurfaceVariant },
      divider: c.outlineVariant,
    },
    shape: { borderRadius: 4 },
    typography: {
      fontFamily: 'Roboto, system-ui, sans-serif',
      h3: { ...ts('displaySmall'), letterSpacing: -0.5 }, h4: ts('headlineMedium'), h5: ts('headlineSmall'), h6: ts('titleLarge'),
      subtitle1: ts('titleMedium'), subtitle2: ts('titleSmall'),
      body1: ts('bodyLarge'), body2: ts('bodyMedium'), caption: ts('bodySmall'), overline: { ...ts('labelMedium'), letterSpacing: 0.8 },
      button: { ...ts('labelLarge'), textTransform: 'none' },
    },
    components: {
      MuiButton: { styleOverrides: { root: { borderRadius: shape.full, paddingInline: 20 } } },
      MuiChip: { styleOverrides: { root: { borderRadius: shape.sm } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none', '&.MuiPaper-elevation0': { border: `1px solid ${c.outlineVariant}` } }, rounded: { borderRadius: shape.md } } },
      MuiCard: { styleOverrides: { root: { borderRadius: shape.md } } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: shape.xl, backgroundColor: c.surfaceContainerHigh } } },
      MuiTabs: { styleOverrides: { indicator: { height: 3, borderRadius: '3px 3px 0 0' } } },
      MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500, minHeight: 48 } } },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: shape.sm } } },
      MuiMenu: { styleOverrides: { paper: { borderRadius: shape.xs, backgroundColor: c.surfaceContainer } } },
      MuiFab: { styleOverrides: { root: { borderRadius: shape.lg, boxShadow: '0 1px 3px rgba(0,0,0,.3), 0 4px 8px 3px rgba(0,0,0,.15)' } } },
    },
  });
}
/** Cores M3 do tema atual (respeitam a cor da mesa) + acentos e resolução de cores de estilo. */
export function useM3() {
  const th = useTheme();
  const mode = th.palette.mode;
  return {
    c: th.m3, mode,
    accent: (key: string, custom?: string) => (custom ? accentFromColor(custom, mode) : accentFor(key, mode)),
    resolve: (v?: string) => resolveColor(v, mode) ?? (v?.startsWith('m3:') ? (th.m3 as unknown as Record<string, string>)[v.slice(3)] : v),
  };
}
