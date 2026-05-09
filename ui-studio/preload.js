const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("uiStudioProject", {
  saveProject: (payload) => ipcRenderer.invoke("project:save", payload),
  loadProject: () => ipcRenderer.invoke("project:load")
});
