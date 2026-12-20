const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bm', {
  print: (opts) => ipcRenderer.send('print', opts),
  onPrinted: (cb) => ipcRenderer.on('print-done', (_e, ok, reason) => cb(ok, reason))
});
