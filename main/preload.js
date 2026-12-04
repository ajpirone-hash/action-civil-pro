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
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateReady: cb => { ipcRenderer.on('update:ready', (_e, v) => cb(v)); }
});
