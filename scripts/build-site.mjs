// Monta o site estático para o Cloudflare: landing na raiz e o app web (sem backend, limpo, com tela de cadastro) em /app/.
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

const out = 'dist-site';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync('site/landing', out, { recursive: true });
execSync('npm run build -w @td/web', { stdio: 'inherit', env: { ...process.env, TD_BASE: '/app/', VITE_TD_CLEAN: '1', VITE_TD_API: process.env.VITE_TD_API ?? 'https://api.tablesanddices.com.br' } });
cpSync('apps/web/dist', `${out}/app`, { recursive: true });
// PWA: manifest e service worker da landing (o app tem os seus em /app/). Instalar abre sempre em /app/.
writeFileSync(`${out}/manifest.webmanifest`, JSON.stringify({ id: '/app/', name: 'Tables and Dices', short_name: 'T&D', description: 'Mesas de RPG com mapa, dados, fichas, wiki, chat e voz.', lang: 'pt-BR', start_url: '/app/', scope: '/', display: 'standalone', background_color: '#141218', theme_color: '#6750A4', icons: [{ src: '/app/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/app/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/app/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 2));
writeFileSync(`${out}/sw.js`, [
  '// Landing: rede primeiro; sem rede, a última versão guardada. O app (/app/) tem o próprio service worker.',
  "const C = 'td-site-1';",
  "self.addEventListener('install', () => self.skipWaiting());",
  "self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));",
  "self.addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/app/')) return; e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(C).then((k) => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request))); });",
  '',
].join('\n'));
// /app sem barra vai para /app/. Sem regra curinga: a Cloudflare rejeita `/app/* /app/index.html 200` (laço).
writeFileSync(`${out}/_redirects`, '/app /app/ 301\n');
// 404.html: com ele a Cloudflare NÃO cai na landing para caminhos inexistentes; links diretos do app (/app/mesas/…) voltam para /app/ e o app restaura o caminho.
writeFileSync(`${out}/404.html`, `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>T&D</title>
<script>var l=location;if(l.pathname.indexOf('/app/')===0){l.replace('/app/?__p='+encodeURIComponent(l.pathname.slice(4)+l.search+l.hash));}</script>
<body style="font-family:system-ui;background:#141218;color:#E6E0E9;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center"><div><h1>Página não encontrada</h1><p><a style="color:#D0BCFF" href="/">Voltar ao site</a> · <a style="color:#D0BCFF" href="/app/">Abrir o app</a></p></div></body></html>`);
writeFileSync(`${out}/_headers`, '/app/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/sw.js\n  Cache-Control: no-cache\n/app/sw.js\n  Cache-Control: no-cache\n');
console.log(`Site pronto em ${out}/`);
