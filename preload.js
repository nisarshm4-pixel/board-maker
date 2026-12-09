const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bm', { print: (opts) => ipcRenderer.send('print', opts) });
