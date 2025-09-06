// All of the Node.js APIs are available in the preload process.
// It has the same sandbox as a Chrome extension.
const { contextBridge, ipcRenderer } = require('electron');

// Expose functions to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // Configuration functions
  getConfig: () => ipcRenderer.invoke('get-config'),
  updateConfig: (config) => ipcRenderer.invoke('update-config', config),
  
  // Scraping functions
  startScraping: (permissionConfirmed) => ipcRenderer.invoke('start-scraping', permissionConfirmed),
  
  // Directory functions
  openOutputDirectory: () => ipcRenderer.invoke('open-output-directory'),
  
  // Events
  onScrapingEvent: (callback) => ipcRenderer.on('scraping-event', callback)
});
