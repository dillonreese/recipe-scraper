const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const fs = require('fs-extra');
const { spawn } = require('child_process');
const fsSync = require('fs');
const RecipeScraper = require('./scraper');

// Set the application name early
app.setName('Recipe Scraper');

// Store reference to the main window
let mainWindow;

// Set the dock icon when the app is ready
app.whenReady().then(() => {
  // Set the dock icon on macOS
  if (process.platform === 'darwin') {
    try {
      const iconPath = path.join(__dirname, 'build', 'icon.icns');
      // Check if file exists before trying to set it
      if (fsSync.existsSync(iconPath)) {
        app.dock.setIcon(iconPath);
      } else {
        console.warn('Dock icon file not found:', iconPath);
      }
    } catch (error) {
      console.error('Failed to set dock icon:', error);
    }
  }
});

const createWindow = () => {
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 800,
    height: 850,
    title: 'Recipe Scraper',
    icon: path.join(__dirname, 'build', 'icon.icns'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  // Load the index.html of the app.
  mainWindow.loadFile('public/index.html');
};

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.on('ready', () => {
  // Set the application name
  app.setName('Recipe Scraper');
  
 // Configure the about panel options
  if (process.platform === 'darwin') {
    app.setAboutPanelOptions({
      applicationName: 'Recipe Scraper',
      applicationVersion: '1.0.0',
      copyright: 'Copyright © 2025 Recipe Scraper'
    });
  }
  
  // Create the application menu
  const menuTemplate = [
    {
      label: 'Recipe Scraper',
      submenu: [
        {
          label: 'About Recipe Scraper',
          role: 'about'
        },
        {
          type: 'separator'
        },
        {
          label: 'Quit',
          accelerator: 'CmdOrCtrl+Q',
          click() {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        {
          label: 'Undo',
          accelerator: 'CmdOrCtrl+Z',
          role: 'undo'
        },
        {
          label: 'Redo',
          accelerator: 'Shift+CmdOrCtrl+Z',
          role: 'redo'
        },
        {
          type: 'separator'
        },
        {
          label: 'Cut',
          accelerator: 'CmdOrCtrl+X',
          role: 'cut'
        },
        {
          label: 'Copy',
          accelerator: 'CmdOrCtrl+C',
          role: 'copy'
        },
        {
          label: 'Paste',
          accelerator: 'CmdOrCtrl+V',
          role: 'paste'
        },
        {
          label: 'Select All',
          accelerator: 'CmdOrCtrl+A',
          role: 'selectall'
        }
      ]
    }
  ];
  
  // Create and set the menu
  const menu = Menu.buildFromTemplate(menuTemplate);
  Menu.setApplicationMenu(menu);
  
  // Create the main window
  createWindow();
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// IPC handlers
ipcMain.handle('get-config', async () => {
  try {
    // Use userData directory for config in packaged apps
    const configPath = app.isPackaged ? 
      path.join(app.getPath('userData'), 'config.json') : 
      path.join(__dirname, 'config.json');
    
    const config = await fs.readJson(configPath);
    
    // Clear the siteUrl to start with a blank field
    config.siteUrl = '';
    
    return config;
  } catch (error) {
    console.error('Failed to read configuration:', error);
    // Return default configuration with blank siteUrl
    return {
      siteUrl: '',
      maxRecipes: 100,
      delayBetweenRequests: 1000,
      outputDir: './recipes'
    };
  }
});

ipcMain.handle('update-config', async (event, newConfig) => {
  try {
    // Use userData directory for config in packaged apps
    const configPath = app.isPackaged ? 
      path.join(app.getPath('userData'), 'config.json') : 
      path.join(__dirname, 'config.json');
    
    await fs.writeJson(configPath, newConfig, { spaces: 2 });
    return { success: true, message: 'Configuration updated successfully' };
  } catch (error) {
    console.error('Failed to update configuration:', error);
    return { error: 'Failed to update configuration' };
  }
});

ipcMain.handle('start-scraping', async (event, permissionConfirmed) => {
  if (!permissionConfirmed) {
    return { error: 'Permission confirmation is required. Please confirm that you have the right to scrape the target website.' };
  }
  
  try {
    console.log('Starting scraping process...');
    
    // Load current configuration
    // Use userData directory for config in packaged apps
    const configPath = app.isPackaged ? 
      path.join(app.getPath('userData'), 'config.json') : 
      path.join(__dirname, 'config.json');
    
    const config = await fs.readJson(configPath);
    console.log('Loaded configuration:', config);
    
    // Adjust output directory for packaged apps
    const isPackaged = app.isPackaged;
    console.log('App is packaged:', isPackaged);
    
    if (!isPackaged) {
      // In development mode, resolve relative paths against the current working directory
      if (config.outputDir) {
        if (path.isAbsolute(config.outputDir)) {
          // If it's an absolute path, use it as is
          config.outputDir = config.outputDir;
        } else {
          // If it's a relative path, resolve it against the current working directory
          config.outputDir = path.resolve(process.cwd(), config.outputDir);
        }
      } else {
        // Default directory for development mode
        config.outputDir = path.resolve(process.cwd(), 'recipes');
      }
    } else {
      // In packaged mode, resolve relative paths against the documents directory
      if (config.outputDir) {
        if (path.isAbsolute(config.outputDir)) {
          // If it's an absolute path, use it as is
          config.outputDir = config.outputDir;
        } else {
          // If it's a relative path, resolve it against the documents directory
          config.outputDir = path.join(app.getPath('documents'), config.outputDir);
        }
      } else {
        // Default directory for packaged apps
        config.outputDir = path.join(app.getPath('documents'), 'Recipe Scraper', 'recipes');
      }
    }
    
    console.log('Adjusted output directory:', config.outputDir);
    
    // Ensure the output directory exists
    await fs.ensureDir(config.outputDir);
    console.log('Output directory ensured');
    
    // Create the scraper instance
    console.log('Creating scraper instance...');
    const scraper = new RecipeScraper(config);
    console.log('Scraper instance created');
    
    // Forward scraper events to the UI
    scraper.on('start', (data) => {
      console.log('Scraper start event:', data);
      mainWindow.webContents.send('scraping-event', { type: 'start', data });
    });
    
    scraper.on('discovered', (data) => {
      console.log('Scraper discovered event:', data);
      mainWindow.webContents.send('scraping-event', { type: 'discovered', data });
    });
    
    scraper.on('progress', (data) => {
      console.log('Scraper progress event:', data);
      mainWindow.webContents.send('scraping-event', { type: 'progress', data });
    });
    
    scraper.on('skip', (data) => {
      console.log('Scraper skip event:', data);
      mainWindow.webContents.send('scraping-event', { type: 'skip', data });
    });
    
    scraper.on('save', (data) => {
      console.log('Scraper save event:', data);
      mainWindow.webContents.send('scraping-event', { type: 'save', data });
    });
    
    scraper.on('info', (data) => {
      console.log('Scraper info event:', data);
      mainWindow.webContents.send('scraping-event', { type: 'info', data });
    });
    
    scraper.on('error', (data) => {
      console.log('Scraper error event:', data);
      mainWindow.webContents.send('scraping-event', { type: 'error', data });
    });
    
    scraper.on('complete', (data) => {
      console.log('Scraper complete event:', data);
      mainWindow.webContents.send('scraping-event', { type: 'complete', data });
    });
    
    // Start the scraping process
    console.log('Starting scraper.scrape()...');
    await scraper.scrape();
    console.log('Scraping completed');
    
    return { success: true, message: 'Scraping completed successfully' };
  } catch (error) {
    console.error('Failed to start scraping:', error);
    mainWindow.webContents.send('scraping-event', { type: 'error', data: { message: 'Scraping error: ' + error.message, stack: error.stack } });
    return { error: 'Failed to start scraping: ' + error.message };
  }
});

ipcMain.handle('open-output-directory', async () => {
  try {
    // Load current configuration
    // Use userData directory for config in packaged apps
    const configPath = app.isPackaged ? 
      path.join(app.getPath('userData'), 'config.json') : 
      path.join(__dirname, 'config.json');
    
    const config = await fs.readJson(configPath);
    
    let outputDir;
    
    // Check if we're running in a packaged app
    const isPackaged = app.isPackaged;
    
    if (!isPackaged) {
      // In development mode, resolve relative paths against the current working directory
      if (config.outputDir) {
        if (path.isAbsolute(config.outputDir)) {
          // If it's an absolute path, use it as is
          outputDir = config.outputDir;
        } else {
          // If it's a relative path, resolve it against the current working directory
          outputDir = path.resolve(process.cwd(), config.outputDir);
        }
      } else {
        // Default directory for development mode
        outputDir = path.resolve(process.cwd(), 'recipes');
      }
    } else {
      // In packaged mode, resolve relative paths against the documents directory
      if (config.outputDir) {
        if (path.isAbsolute(config.outputDir)) {
          // If it's an absolute path, use it as is
          outputDir = config.outputDir;
        } else {
          // If it's a relative path, resolve it against the documents directory
          outputDir = path.join(app.getPath('documents'), config.outputDir);
        }
      } else {
        // Default directory for packaged apps
        outputDir = path.join(app.getPath('documents'), 'Recipe Scraper', 'recipes');
      }
    }
    
    // Ensure the directory exists
    await fs.ensureDir(outputDir);
    
    // Open the directory in the file explorer
    const { shell } = require('electron');
    await shell.openPath(outputDir);
    
    return { success: true, message: 'Output directory opened successfully' };
  } catch (error) {
    console.error('Failed to open output directory:', error);
    return { error: 'Failed to open output directory: ' + error.message };
  }
});

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and import them here.
