const { app, BrowserWindow, ipcMain, protocol, net, shell, session, desktopCapturer, Tray, Menu, nativeImage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const DEV_URL = process.env.TD_DEV_URL;
// NixOS: o sandbox do Chromium derruba o Electron com SIGILL (sem o helper setuid). Em binários do nix store desligamos o sandbox do processo.
if (process.env.TD_NO_SANDBOX === '1' || (process.execPath.startsWith('/nix/store') && process.env.TD_NO_SANDBOX !== '0')) app.commandLine.appendSwitch('no-sandbox');
const distDir = () => (app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, '..', 'web', 'dist'));

// app://td/… serve o build do web (com fallback de SPA), assim as rotas e o localStorage funcionam como num site.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

const ICON = path.join(__dirname, 'build', 'icon.png');
let win, tray = null, quitting = false;
if (process.platform === 'win32') app.setAppUserModelId('app.td.tablesanddices');
// Uma instância só: abrir o app de novo traz a janela de volta (ela pode estar na bandeja).
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => showWindow());
function showWindow() { if (!win || win.isDestroyed()) return createWindow(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
function createTray() {
  if (tray) return;
  try {
    tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 24, height: 24 }));
    tray.setToolTip('T&D');
    tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Abrir o T&D', click: showWindow }, { type: 'separator' }, { label: 'Sair', click: () => { quitting = true; app.quit(); } }]));
    tray.on('click', showWindow);
  } catch (e) { console.error('[desktop] bandeja indisponível', e); }
}
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 420, minHeight: 560, show: false,
    frame: false, backgroundColor: '#1c1b1f', title: 'T&D', icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  const show = () => { if (!win.isDestroyed() && !win.isVisible()) win.show(); };
  win.once('ready-to-show', show); setTimeout(show, 2500);   // nunca deixa a janela invisível se a página demorar
  win.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error(`[desktop] falha ao carregar ${url}: ${desc} (${code})`);
    const msg = `<body style="font:16px sans-serif;background:#1c1b1f;color:#e6e0e9;padding:32px"><h2>Não consegui abrir o T&amp;D</h2><p>${desc} — ${url}</p><p>Em desenvolvimento, rode <code>npm run dev:web</code> em outro terminal e reabra. Em produção, rode <code>npm run build -w @td/web</code> antes.</p></body>`;
    void win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(msg)); show();
  });
  // Fechar a janela só a esconde (como o Discord): o app segue na bandeja, com as chamadas e a sincronização ativas. "Sair" no menu da bandeja encerra de vez.
  win.on('close', (e) => { if (!quitting && tray) { e.preventDefault(); win.hide(); } });
  win.loadURL(DEV_URL || 'app://td/');
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  const push = () => win.webContents.send('td:window-state', { maximized: win.isMaximized() || win.isFullScreen() });
  win.on('maximize', push); win.on('unmaximize', push); win.on('enter-full-screen', push); win.on('leave-full-screen', push);
  win.webContents.on('did-finish-load', push);
}

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const u = new URL(req.url); let p = path.normalize(decodeURIComponent(u.pathname)).replace(/^([/\\])+/, '');
    let file = path.join(distDir(), p);
    if (!file.startsWith(distDir()) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(distDir(), 'index.html');
    return net.fetch(pathToFileURL(file).toString());
  });
  // Microfone, câmera e compartilhamento de tela para as chamadas.
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(['media', 'display-capture', 'fullscreen', 'clipboard-sanitized-write', 'notifications'].includes(perm)));
  session.defaultSession.setDisplayMediaRequestHandler(async (_req, cb) => {
    const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
    cb(sources[0] ? { video: sources[0] } : {});
  });
  ipcMain.on('td:win', (e, action) => {
    const w = BrowserWindow.fromWebContents(e.sender); if (!w) return;
    if (action === 'minimize') w.minimize();
    else if (action === 'toggle-maximize') (w.isMaximized() ? w.unmaximize() : w.maximize());
    else if (action === 'close') w.close();
  });
  createTray();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { if (process.platform !== 'darwin' && (quitting || !tray)) app.quit(); });
