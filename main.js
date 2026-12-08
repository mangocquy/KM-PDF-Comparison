const { app, BrowserWindow, protocol, ipcMain, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const SRC = path.join(__dirname, 'src');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.bcmap': 'application/octet-stream', '.pfb': 'application/octet-stream', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

let win = null;

function pdfArgs(argv) {
  return argv.filter((a) => /\.pdf$/i.test(a) && fs.existsSync(a)).slice(0, 2);
}
function readFiles(paths) {
  return paths.map((p) => ({ name: path.basename(p), data: fs.readFileSync(p) }));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1500, height: 920, minWidth: 1000, minHeight: 640,
    backgroundColor: '#0e1116', title: 'KM PDF Comparison', show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, nodeIntegrationInSubFrames: true } /* preload chạy cả trong 2 tab (iframe) để có window.api */
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { win.show(); win.maximize(); });
  win.loadURL('app://local/shell.html'); // khung 2 tab: So sánh bản vẽ | KM riot
  win.webContents.session.on('will-download', (_e, item) => {
    item.once('done', (_ev, state) => { if (win && !win.isDestroyed()) win.webContents.send('download-done', { state, path: item.getSavePath() }); });
  });
  win.on('closed', () => { win = null; });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); const f = pdfArgs(argv.slice(1)); if (f.length) win.webContents.send('open-files', readFiles(f)); }
  });
  app.whenReady().then(() => {
    protocol.handle('app', async (req) => {
      const u = new URL(req.url);
      let p = decodeURIComponent(u.pathname); if (p === '/' || p === '') p = '/shell.html';
      const full = path.normalize(path.join(SRC, p));
      if (!full.startsWith(SRC)) return new Response('Forbidden', { status: 403 });
      try {
        const buf = await fs.promises.readFile(full);
        return new Response(buf, { headers: { 'content-type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream' } });
      } catch (e) { return new Response('Not found', { status: 404 }); }
    });
    ipcMain.handle('get-initial-files', () => readFiles(pdfArgs(app.isPackaged ? process.argv.slice(1) : process.argv.slice(2))));
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
