'use strict';
const { app, BrowserWindow, ipcMain, shell, dialog, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { LocalDB } = require('./db');
const F = require('./files');

app.setName('Action Civil PRO');
if(process.env.ACP_DATA_DIR) app.setPath('userData', process.env.ACP_DATA_DIR);   // tests use a temp folder
const DATA_DIR = app.getPath('userData');                // %APPDATA%\Action Civil PRO (not OneDrive)
const DB_FILE = path.join(DATA_DIR, 'civil.sqlite');
const STATE_FILE = path.join(DATA_DIR, 'window.json');

if(!app.requestSingleInstanceLock()){ app.quit(); }

let win = null, db = null;

function readState(){ try{ return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); }catch(_){ return { width: 1400, height: 900 }; } }
function saveState(){
  if(!win || win.isDestroyed()) return;
  const b = win.getNormalBounds();
  try{ fs.writeFileSync(STATE_FILE, JSON.stringify({ ...b, max: win.isMaximized() })); }catch(_){}
}
function onScreen(s){
  if(s.x == null) return false;
  return screen.getAllDisplays().some(d => { const a = d.workArea;
    return s.x < a.x + a.width && s.x + s.width > a.x && s.y < a.y + a.height && s.y + s.height > a.y; });
}

function createWindow(){
  const s = readState();
  win = new BrowserWindow({
    width: s.width || 1400, height: s.height || 900, ...(onScreen(s) ? { x: s.x, y: s.y } : {}),
    minWidth: 1000, minHeight: 640, show: false, backgroundColor: '#0f1a2b',
    title: 'Action Civil PRO', icon: path.join(__dirname, '..', 'renderer', 'icons', 'icon-512.png'),
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true }
  });
  if(s.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', saveState);
  // Links to websites open in the normal browser; the app window never leaves the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if(/^https?:/i.test(url)){ shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };                       // blob: previews of letters and PDFs
  });
  win.webContents.on('will-navigate', (e, url) => { if(!url.startsWith('file:')){ e.preventDefault(); if(/^https?:/i.test(url)) shell.openExternal(url); } });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

app.on('second-instance', () => { if(win){ if(win.isMinimized()) win.restore(); win.focus(); } });

/* ---------- data ---------- */
ipcMain.on('db:load', e => { try{ e.returnValue = db.load(); }catch(err){ console.error(err); e.returnValue = null; } });
ipcMain.handle('db:save', (_e, data) => { db.save(data); return true; });
ipcMain.on('db:saveSync', (e, data) => { try{ db.save(data); e.returnValue = true; }catch(err){ console.error(err); e.returnValue = false; } });
ipcMain.handle('app:info', () => ({ version: app.getVersion(), dataDir: DATA_DIR, dbFile: DB_FILE }));
ipcMain.handle('app:openDataFolder', () => shell.openPath(DATA_DIR));

/* ---------- job folders (writes only inside the projects folder, never over a file) ---------- */
const rootOf = setting => F.resolveRoot(setting, app.getPath('documents'));
const guard = (setting, p) => { if(!F.inside(rootOf(setting), p)) throw new Error('That file is not in the projects folder'); return p; };
ipcMain.handle('fs:root', (_e, setting) => rootOf(setting));
ipcMain.handle('fs:ensure', (_e, setting, folder) => F.ensureJob(rootOf(setting), folder));
ipcMain.handle('fs:save', (_e, setting, folder, sub, name, bytes) => F.saveNew(rootOf(setting), folder, sub, name, bytes));
ipcMain.handle('fs:list', (_e, setting, folder) => F.listJob(rootOf(setting), folder));
ipcMain.handle('fs:thumb', (_e, setting, p, w) => { const f = guard(setting, p); const { nativeImage } = require('electron'); const im = nativeImage.createFromPath(f); if(im.isEmpty()) return ''; const sz = im.getSize(); return (sz.width > (w || 360) ? im.resize({ width: w || 360, quality: 'good' }) : im).toDataURL(); });
ipcMain.handle('fs:search', (_e, setting, q) => require('./search').search(rootOf(setting), q));
ipcMain.handle('fs:open', async (_e, setting, p) => { const err = await shell.openPath(guard(setting, p)); if(err) throw new Error(err); return true; });
ipcMain.handle('fs:show', (_e, setting, p) => { shell.showItemInFolder(guard(setting, p)); return true; });
ipcMain.handle('fs:openFolder', async (_e, setting, folder) => { const d = folder ? F.ensureJob(rootOf(setting), folder) : rootOf(setting); fs.mkdirSync(d, { recursive: true }); await shell.openPath(d); return d; });
ipcMain.handle('fs:pickRoot', async () => { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], title: 'Where should job folders go?' }); return r.canceled ? null : r.filePaths[0]; });

/* ---------- updates (GitHub Releases) ---------- */
function startUpdates(){
  if(!app.isPackaged || process.env.ACP_NO_UPDATES) return;
  let autoUpdater;
  try{ ({ autoUpdater } = require('electron-updater')); }catch(_){ return; }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = false;        // ask first, never restart on its own
  autoUpdater.on('update-downloaded', info => { if(win) win.webContents.send('update:ready', info.version); });
  autoUpdater.on('error', err => console.warn('update:', err && err.message));
  autoUpdater.checkForUpdates().catch(() => {});
  setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 6 * 3600e3);
  ipcMain.handle('update:install', () => autoUpdater.quitAndInstall());
}

app.whenReady().then(async () => {
  try{ db = await LocalDB.open(DB_FILE); }
  catch(err){ dialog.showErrorBox('Action Civil PRO', 'Could not open the data file:\n' + DB_FILE + '\n\n' + err.message); app.quit(); return; }
  createWindow();
  startUpdates();
});
app.on('window-all-closed', () => { app.quit(); });
