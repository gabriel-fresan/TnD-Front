import { Box, Button, Chip, Stack, Typography } from '@mui/material';
import GetApp from '@mui/icons-material/InstallMobileOutlined';
import { useInstall } from '../pwa';
import { useM3 } from '../theme';

/** Instalar o T&D como app (PWA). Mostra o botão quando o navegador permite; no iOS explica o caminho; e avisa que as lojas vêm depois. */
export function InstallApp({ compact }: { compact?: boolean }) {
  const { c } = useM3(); const i = useInstall();
  if (i.installed) return compact ? null : <Typography variant="body2" color="text.secondary">O T&D já está instalado neste dispositivo.</Typography>;
  return (
    <Box sx={{ p: 2, borderRadius: 4, bgcolor: c.surfaceContainerHigh }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <GetApp sx={{ color: c.primary }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle2">Instalar como app</Typography>
          <Typography variant="caption" color="text.secondary" component="div">
            {i.canPrompt ? 'Abre em tela cheia, com ícone na tela inicial e funciona sem internet.'
              : i.ios ? 'No iPhone/iPad: toque em Compartilhar e depois em “Adicionar à Tela de Início”.'
              : 'No Chrome: menu ⋮ → “Instalar app” (ou “Adicionar à tela inicial”).'}
          </Typography>
        </Box>
        {i.canPrompt && <Button variant="contained" size="small" onClick={() => void i.install()}>Instalar</Button>}
      </Stack>
      <Chip size="small" label="App Android e iOS nas lojas: em breve" sx={{ mt: 1.5 }} />
    </Box>
  );
}
