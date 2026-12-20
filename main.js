const { app, BrowserWindow, Menu, ipcMain, session } = require('electron');
const path = require('path');

// Fully offline: never touch the network (no updates, no telemetry, no background requests).
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-sync');
app.commandLine.appendSwitch('no-pings');
app.commandLine.appendSwitch('disable-domain-reliability');
app.commandLine.appendSwitch('disable-features', 'NetworkPrediction,OptimizationHints,MediaRouter,Translate');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let win = null;

  function createWindow() {
    win = new BrowserWindow({
      width: 1440,
      height: 900,
      minWidth: 1000,
      minHeight: 650,
      backgroundColor: '#f3f4f6',
      title: 'Board Maker',
      icon: path.join(__dirname, 'build', 'icon.png'),
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        sandbox: true,
        spellcheck: false,
        webviewTag: false,
        webSecurity: true,
        allowRunningInsecureContent: false
      }
    });
    win.loadFile(path.join(__dirname, 'app', 'index.html'));
    // never open another window or leave the app (no browser, no internet)
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e, url) => { if (url !== win.webContents.getURL()) e.preventDefault(); }); // a dropped file must never replace the app
    win.on('closed', () => { win = null; });
  }

  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  // silent print straight to the Windows default printer
  ipcMain.on('print', (e, o) => {
    const sizes = ['A3', 'A4', 'A5', 'A6'];
    const pageSize = sizes.includes(o && o.pageSize) ? o.pageSize : 'A4';
    e.sender.print({
      silent: !(o && o.dialog),
      printBackground: true,
      pageSize,
      landscape: !!(o && o.landscape),
      margins: { marginType: 'none' }
    }, (ok, reason) => {
      if (!ok) console.error('Print failed:', reason);
      if (!e.sender.isDestroyed()) e.sender.send('print-done', ok, reason || '');
    });
  });

  app.whenReady().then(() => {
    const ses = session.defaultSession;
    // block every request that is not a local file / inline data
    ses.webRequest.onBeforeRequest((details, cb) => cb({ cancel: !/^(file|data|blob|devtools):/i.test(details.url) }));
    ses.setPermissionRequestHandler((wc, permission, cb) => cb(false));
    ses.setPermissionCheckHandler(() => false);
    Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
