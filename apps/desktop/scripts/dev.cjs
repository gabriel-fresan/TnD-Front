// Abre o app desktop apontando para o servidor de desenvolvimento do web (npm run dev:web em outro terminal).
// Procura o servidor nas portas 5173–5185 (o Vite sobe na próxima livre se a 5173 estiver ocupada).
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const get = (url) => new Promise((res) => { const r = http.get(url, { timeout: 800 }, (resp) => { let b = ''; resp.on('data', (d) => (b += d)); resp.on('end', () => res(b)); }); r.on('error', () => res('')); r.on('timeout', () => { r.destroy(); res(''); }); });
async function findDevUrl() {
  if (process.env.TD_DEV_URL) return process.env.TD_DEV_URL;
  for (let p = 5173; p <= 5185; p++) { const html = await get(`http://localhost:${p}/`); if (html.includes('T&amp;D') || html.includes('T&D') || html.includes('id="root"')) return `http://localhost:${p}`; }
  return '';
}
(async () => {
  const electron = require('electron');   // com ELECTRON_OVERRIDE_DIST_PATH (shell.nix) aponta para o Electron do nixpkgs
  if (typeof electron !== 'string' || !fs.existsSync(electron)) { console.error('Electron não encontrado. No NixOS rode `nix-shell` na raiz do projeto antes (veja shell.nix).'); process.exit(1); }
  if (fs.existsSync('/run/current-system') && !process.env.ELECTRON_OVERRIDE_DIST_PATH) console.warn('Aviso: NixOS fora do shell.nix; o binário do npm provavelmente não abre. Rode `nix-shell` na raiz.');
  const url = await findDevUrl();
  if (!url) { console.error('Não achei o servidor do web. Em outro terminal rode `npm run dev:web` e tente de novo (ou defina TD_DEV_URL).'); process.exit(1); }
  console.log(`[desktop] Electron: ${electron}\n[desktop] Carregando: ${url}`);
  // No NixOS o sandbox do Chromium derruba o processo com SIGILL (falta o helper setuid); em desenvolvimento rodamos sem ele.
  const noSandbox = process.env.TD_NO_SANDBOX === '1' || (electron.startsWith('/nix/store') && process.env.TD_NO_SANDBOX !== '0');
  const child = spawn(electron, [path.join(__dirname, '..'), '--ozone-platform-hint=auto', '--enable-logging', ...(noSandbox ? ['--no-sandbox'] : [])], { stdio: 'inherit', env: { ...process.env, TD_DEV_URL: url, NIXOS_OZONE_WL: '1' } });
  child.on('error', (e) => { console.error('[desktop] Falha ao iniciar o Electron:', e.message); process.exit(1); });
  child.on('exit', (code, sig) => { console.log(`[desktop] Electron saiu (código ${code}, sinal ${sig})`); process.exit(code ?? 0); });
})();
