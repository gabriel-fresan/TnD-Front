import { Box, ButtonBase, Tooltip, Typography } from '@mui/material';
import { SWATCHES } from '@td/theme';
import { useM3 } from '../theme';

/** Paleta M3 + cor livre. `value` vazio = padrão. */
export function ColorPicker({ label, value, onChange, allowClear = true }: { label: string; value?: string; onChange: (v: string | undefined) => void; allowClear?: boolean }) {
  const { c, resolve } = useM3();
  const hex = (resolve(value) ?? '#888888');
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 0.5, alignItems: 'center' }}>
        {allowClear && <Tooltip title="Padrão"><ButtonBase aria-label={`${label}: padrão`} aria-pressed={!value} onClick={() => onChange(undefined)} sx={{ width: 28, height: 28, borderRadius: '50%', border: `1.5px solid ${!value ? c.primary : c.outline}`, fontSize: 12, color: c.onSurfaceVariant }}>∅</ButtonBase></Tooltip>}
        {SWATCHES.map((s) => (
          <Tooltip key={s.v} title={s.label}>
            <ButtonBase aria-label={`${label}: ${s.label}`} aria-pressed={value === s.v} onClick={() => onChange(s.v)}
              sx={{ width: 28, height: 28, borderRadius: '50%', border: `2px solid ${value === s.v ? c.primary : c.outlineVariant}`, bgcolor: s.v === 'transparent' ? undefined : resolve(s.v), backgroundImage: s.v === 'transparent' ? `repeating-conic-gradient(${c.outlineVariant} 0% 25%, transparent 0% 50%)` : undefined, backgroundSize: '10px 10px' }} />
          </Tooltip>
        ))}
        <input type="color" aria-label={`${label}: cor livre`} value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : '#888888'} onChange={(e) => onChange(e.target.value)} style={{ width: 32, height: 28, border: 0, background: 'none', padding: 0 }} />
      </Box>
    </Box>
  );
}
