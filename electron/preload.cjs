const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('marsDesktop', {
  platform: process.platform,
});
