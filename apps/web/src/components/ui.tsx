import { ReactNode } from 'react';
import { Avatar, AvatarGroup, Box, Button, IconButton, Typography } from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import { initials } from '@td/theme';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@td/core';
import { useM3 } from '../theme';

/** Decoração: d20 em linha + pontos, em tom do acento. */
function Decor({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 200 120" preserveAspectRatio="xMaxYMax slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden>
      <defs><pattern id="cdots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill={color} opacity=".35" /></pattern></defs>
      <rect width="200" height="120" fill="url(#cdots)" opacity=".6" />
      <g fill="none" stroke={color} strokeWidth="2" opacity=".45" transform="translate(120 30) scale(1.1)">
        <polygon points="50,2 94,26 94,74 50,98 6,74 6,26" />
        <polygon points="50,2 94,74 6,74" /><line x1="50" y1="2" x2="50" y2="74" /><line x1="6" y1="26" x2="94" y2="74" /><line x1="94" y1="26" x2="6" y2="74" />
      </g>
    </svg>
  );
}

export function Cover({ seed, height = 110, radius = 0, children, sx, banner, accentColor }: { seed: string; height?: number; radius?: number | string; children?: ReactNode; sx?: object; banner?: { uri?: string; color?: string }; accentColor?: string }) {
  const { accent } = useM3();
  const a = accent(seed, banner?.color ?? accentColor);
  const img = banner?.uri;
  return (
    <Box sx={{ position: 'relative', height, overflow: 'hidden', borderRadius: radius, background: img ? `center / cover no-repeat url(\"${img}\")` : `linear-gradient(135deg, ${a.container}, ${a.faint})`, color: img ? '#fff' : a.onContainer, textShadow: img ? '0 1px 4px rgba(0,0,0,.6)' : undefined, ...sx }}>
      {img ? <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,.05), rgba(0,0,0,.55))' }} /> : <Decor color={a.solid} />}
      <Box sx={{ position: 'relative', height: '100%' }}>{children}</Box>
    </Box>
  );
}

export function UserAvatar({ id, size = 32 }: { id: string; size?: number }) {
  const user = useApp((s) => s.users.find((u) => u.id === id));
  const { accent } = useM3();
  const name = user?.displayName || user?.name || '?';
  const a = accent(id, user?.avatarColor);
  return <Avatar title={name} src={user?.avatarUri} sx={{ width: size, height: size, fontSize: size * 0.4, bgcolor: a.solid, color: a.onSolid }}>{initials(name)}</Avatar>;
}
export function AvatarStack({ ids, max = 4, size = 28 }: { ids: string[]; max?: number; size?: number }) {
  return <AvatarGroup max={max} sx={{ '& .MuiAvatar-root': { width: size, height: size, fontSize: size * 0.4, borderColor: 'background.paper' } }}>{ids.map((i) => <UserAvatar key={i} id={i} size={size} />)}</AvatarGroup>;
}
export function Monogram({ seed, label, size = 56, round = true }: { seed: string; label: string; size?: number; round?: boolean }) {
  const { accent } = useM3(); const a = accent(seed);
  return <Avatar variant={round ? 'circular' : 'rounded'} sx={{ width: size, height: size, fontSize: size * 0.4, fontWeight: 500, bgcolor: a.container, color: a.onContainer }}>{initials(label)}</Avatar>;
}

export function PageHeader({ title, subtitle, actions, back }: { title: string; subtitle?: string; actions?: ReactNode; back?: boolean }) {
  const nav = useNavigate();
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1, mb: 2.5, flexWrap: 'wrap' }}>
      {back && <IconButton aria-label="voltar" onClick={() => nav(-1)} sx={{ mb: 0.5 }}><ArrowBack /></IconButton>}
      <Box sx={{ flex: 1, minWidth: 200 }}>
        <Typography variant="h5" component="h1" sx={back ? { fontWeight: 400 } : { position: 'absolute', left: 0, top: 0, width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{title}</Typography>
        {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
      </Box>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>{actions}</Box>
    </Box>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Box sx={{ mb: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5 }}>
        <Typography variant="subtitle1" sx={{ flex: 1, fontWeight: 500 }}>{title}</Typography>{action}
      </Box>
      {children}
    </Box>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  const { c } = useM3();
  return (
    <Box sx={{ textAlign: 'center', py: 6, px: 2 }}>
      <Box sx={{ width: 72, height: 72, mx: 'auto', mb: 2, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: c.secondaryContainer, color: c.onSecondaryContainer }}>
        <svg viewBox="0 0 100 100" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="5"><polygon points="50,6 92,28 92,72 50,94 8,72 8,28" /><polygon points="50,6 92,72 8,72" /></svg>
      </Box>
      <Typography variant="h6">{title}</Typography>
      {body && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>{body}</Typography>}
      {action}
    </Box>
  );
}
export const Empty = ({ children }: { children: ReactNode }) => <EmptyState title={String(children)} />;

export const CardGrid = ({ children, min = 240 }: { children: ReactNode; min?: number }) => (
  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))` }}>{children}</Box>
);
export const Fab = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button variant="contained" onClick={onClick} sx={{ borderRadius: 3, py: 1.25 }}>{label}</Button>
);
