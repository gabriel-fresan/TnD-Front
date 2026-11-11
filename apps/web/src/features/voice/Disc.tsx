import { Box } from '@mui/material';
import MusicNote from '@mui/icons-material/MusicNote';
import Cloud from '@mui/icons-material/CloudOutlined';
import { useM3 } from '../../theme';

export const fmt = (st: number) => (isFinite(st) && st > 0 ? `${Math.floor(st / 60)}:${String(Math.floor(st % 60)).padStart(2, '0')}` : '0:00');
export const hue = (s: string) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
/** Capa redonda do disco; gira enquanto a música toca. */
export function Disc({ name, ambient, playing, size = 48, cover }: { name?: string; ambient?: boolean; playing: boolean; size?: number; cover?: string | null }) {
  const { c } = useM3(); const h = hue(name ?? 'td');
  return (
    <Box aria-hidden sx={{ width: size, height: size, flexShrink: 0, borderRadius: '50%', position: 'relative', display: 'grid', placeItems: 'center', color: '#fff', background: cover ? `center / cover url(${cover})` : name ? `conic-gradient(from 30deg, hsl(${h} 60% 45%), hsl(${(h + 60) % 360} 70% 60%), hsl(${(h + 140) % 360} 60% 40%), hsl(${h} 60% 45%))` : c.surfaceContainerHighest, boxShadow: 2, animation: 'tdspin 6s linear infinite', animationPlayState: playing ? 'running' : 'paused', '@keyframes tdspin': { to: { transform: 'rotate(360deg)' } }, '&::after': { content: '""', position: 'absolute', width: size * 0.22, height: size * 0.22, borderRadius: '50%', bgcolor: c.surfaceContainer, boxShadow: 'inset 0 0 0 2px rgba(0,0,0,.2)' } }}>
      {cover ? null : ambient ? <Cloud sx={{ fontSize: size * 0.4, position: 'absolute', top: size * 0.12, opacity: 0.85 }} /> : <MusicNote sx={{ fontSize: size * 0.4, position: 'absolute', top: size * 0.1, opacity: 0.85 }} />}
    </Box>
  );
}

