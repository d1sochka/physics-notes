const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('physicsDesktop', {
  platform: process.platform,
});
