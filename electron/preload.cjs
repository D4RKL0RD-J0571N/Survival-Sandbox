const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('stratawildRuntime', {
  platform: 'desktop',
  os: process.platform,
});
