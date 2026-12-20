const { app, BrowserWindow, Menu, ipcMain, dialog, screen, session } = require('electron');
const path = require('path');

// ================== EDIT THESE TWO NAMES ==================
// Type the printer names EXACTLY as shown in Windows
// (Settings > Printers & scanners). Press Ctrl+Shift+L inside
// the app to see the list of names.
// Leave as is to use the Windows default printer.
const PRINTERS = {
  normal: 'BARCODE',
  shelf:  'SHELF'
};
// ===========================================================


// Fully offline: no internet access from the app.
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-domain-reliability');
app.commandLine.appendSwitch('disable-features', 'Translate,MediaRouter,OptimizationHints');
app.commandLine.appendSwitch('no-pings');

let win;

function createWindow() {
  win = new BrowserWindow({
        width: 800,
    height: Math.min(900, screen.getPrimaryDisplay().workAreaSize.height - 50),
    useContentSize: true,
    minWidth: 800,
    maxWidth: 800,
    maximizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: false,
      nodeIntegration: false
    }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'index.html'));

  // Block every non-local request, external link and permission.
  const ses = session.defaultSession;
  ses.webRequest.onBeforeRequest((details, cb) => cb({ cancel: !/^(file|data|blob|devtools):/i.test(details.url) }));
  ses.setPermissionRequestHandler((wc, permission, cb) => cb(false));
  ses.setPermissionCheckHandler(() => false);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!/^file:/i.test(url)) e.preventDefault(); });

  // Ctrl+Shift+L = show installed printer names
  win.webContents.on('before-input-event', async (e, input) => {
    if (input.type === 'keyDown' && input.control && input.shift &&
        input.key.toLowerCase() === 'l') {
      const list = await win.webContents.getPrintersAsync();
      dialog.showMessageBox(win, {
        type: 'info',
        title: 'Installed printers',
        message: 'Printer names:',
        detail: list.map(p => p.name).join('\n') || 'No printers found'
      });
    }
  });
}

ipcMain.handle('silent-print', (event, opts) => {
  return new Promise((resolve) => {
    let name = PRINTERS[opts.profile] || '';
    if (!name || name.indexOf('PUT ') === 0) name = '';   // default printer

    const options = {
      silent: true,
      printBackground: true,
      margins: { marginType: 'none' },
      pageSize: {
        width: Math.round(opts.w * 25400),    // inches -> microns
        height: Math.round(opts.h * 25400)
      }
    };
    if (name) options.deviceName = name;

    win.webContents.print(options, (success, reason) => {
      // Preload shows the error once; returning the reason avoids a double dialog.
      resolve(success ? true : { success: false, reason: (name || 'Windows default') + ': ' + reason });
    });
  });
});

ipcMain.on('refocus', () => {
  if (!win) return;
  win.blur();
  win.focus();
  win.webContents.focus();
});
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });
  app.whenReady().then(createWindow);
}
app.on('window-all-closed', () => app.quit());
