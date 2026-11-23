import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

/** Gera o service worker final (lista de arquivos para o cache offline) e remove o modelo da pasta publicada. */
function offlineWorker(): Plugin {
  let out = 'dist';
  return {
    name: 'td-offline-worker', apply: 'build',
    configResolved(c) { out = join(c.root, c.build.outDir); },
    writeBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map')).concat(['favicon.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png']);
      const tpl = readFileSync(join(out, 'sw.template.js'), 'utf8');
      writeFileSync(join(out, 'sw.js'), tpl.replace('__VERSION__', Date.now().toString(36)).replace('__PRECACHE__', JSON.stringify(files)));
      unlinkSync(join(out, 'sw.template.js'));
    },
  };
}

// host: expõe o servidor na rede local (testar no celular); allowedHosts libera o nome da máquina.
// TD_BASE: caminho onde o app é publicado (no site ele fica em /app/; no desktop e em dev, na raiz).
export default defineConfig({ base: process.env.TD_BASE || '/', plugins: [react(), offlineWorker()], server: { host: true, allowedHosts: ['galaxybook3', 'localhost'] } });
