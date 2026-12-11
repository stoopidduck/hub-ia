const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hub', {
  getServices: () => ipcRenderer.invoke('get-services'),
  select: (id) => ipcRenderer.send('select', id),
  context: (id) => ipcRenderer.send('context', id),
  onActiveChanged: (cb) => ipcRenderer.on('active-changed', (_e, id) => cb(id)),
});
