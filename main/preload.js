'use strict';
/* The only bridge between the screens and the computer. Keep it small. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  /* sync on purpose: the app reads its data once, before the first screen draws */
  loadData: () => ipcRenderer.sendSync('db:load'),
  saveData: data => ipcRenderer.invoke('db:save', data),
  saveDataNow: data => ipcRenderer.sendSync('db:saveSync', data),
  info: () => ipcRenderer.invoke('app:info'),
  openDataFolder: () => ipcRenderer.invoke('app:openDataFolder'),
  files: {
    root: setting => ipcRenderer.invoke('fs:root', setting),
    ensure: (setting, folder) => ipcRenderer.invoke('fs:ensure', setting, folder),
    save: (setting, folder, sub, name, bytes) => ipcRenderer.invoke('fs:save', setting, folder, sub, name, bytes),
    list: (setting, folder) => ipcRenderer.invoke('fs:list', setting, folder),
    search: (setting, q) => ipcRenderer.invoke('fs:search', setting, q),
    thumb: (setting, p, w) => ipcRenderer.invoke('fs:thumb', setting, p, w),
    open: (setting, p) => ipcRenderer.invoke('fs:open', setting, p),
    show: (setting, p) => ipcRenderer.invoke('fs:show', setting, p),
    openFolder: (setting, folder) => ipcRenderer.invoke('fs:openFolder', setting, folder),
    pickRoot: () => ipcRenderer.invoke('fs:pickRoot')
  },
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateReady: cb => { ipcRenderer.on('update:ready', (_e, v) => cb(v)); }
});
