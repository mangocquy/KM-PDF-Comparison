const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  getInitialFiles: () => ipcRenderer.invoke('get-initial-files'),
  onOpenFiles: (cb) => ipcRenderer.on('open-files', (_e, files) => cb(files)),
  onDownloaded: (cb) => ipcRenderer.on('download-done', (_e, d) => cb(d))
});
