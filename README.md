# T&D – Tables and Dices

Plataforma de RPG de mesa *offline-first*: mapas, fichas, dados, chat e chamadas de voz/vídeo, na web, no celular e no desktop.

🌐 **Site:** https://tablesanddices.com.br

> ⚠️ Versão alfa: algumas funcionalidades ainda estão incompletas.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `packages/core` | Lógica compartilhada (stores, dados, sincronização) |
| `packages/theme` | Tokens de design Material 3 |
| `apps/web` | App web (Vite + React + MUI) |
| `apps/mobile` | App mobile (Expo + React Native) |
| `apps/desktop` | App desktop (Electron) |
| `site/landing` | Site e páginas legais |

## Desenvolvimento

```bash
npm install
npm run dev:web
npm run typecheck && npm test
```

## Licença

All Rights Reserved. Veja [LICENSE](LICENSE).
