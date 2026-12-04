const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('physicsDesktop', {
  platform: process.platform,
  pingTcp: (opts) => ipcRenderer.invoke('device:ping', opts),
  sendWol: (opts) => ipcRenderer.invoke('device:wol', opts),
  sendCommand: (opts) => ipcRenderer.invoke('device:command', opts),
});
