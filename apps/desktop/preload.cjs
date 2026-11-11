const { contextBridge, ipcRenderer } = require('electron');
// O web detecta `window.tdDesktop` e desenha os botões de minimizar, maximizar e fechar no cabeçalho.
contextBridge.exposeInMainWorld('tdDesktop', {
  platform: process.platform,
  minimize: () => ipcRenderer.send('td:win', 'minimize'),
  toggleMaximize: () => ipcRenderer.send('td:win', 'toggle-maximize'),
  close: () => ipcRenderer.send('td:win', 'close'),
  onState: (cb) => { const h = (_e, s) => cb(s); ipcRenderer.on('td:window-state', h); return () => ipcRenderer.removeListener('td:window-state', h); },
});
