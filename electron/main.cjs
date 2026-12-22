const { app, BrowserWindow, Tray, Menu, shell, session, dialog, nativeImage } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const DEFAULT_PORT = Number(process.env.MEDIAVAULT_PORT || 5000);
const APP_URL = `http://127.0.0.1:${DEFAULT_PORT}`;
const ICON_PATH = path.join(__dirname, 'icon.png');

let mainWindow = null;
let splashWindow = null;
let tray = null;
let backendProcess = null;
let spawnedByUs = false;
let isQuitting = false;

// Ensure single running desktop instance
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

function getPaths() {
  if (app.isPackaged) {
    const resDir = process.resourcesPath;
    return {
      backendDir: path.join(resDir, 'backend'),
      backendEntry: path.join(resDir, 'backend', 'src', 'server.js'),
      frontendDist: path.join(resDir, 'frontend', 'dist')
    };
  }
  const rootDir = path.resolve(__dirname, '..');
  return {
    backendDir: path.join(rootDir, 'backend'),
    backendEntry: path.join(rootDir, 'backend', 'src', 'server.js'),
    frontendDist: path.join(rootDir, 'frontend', 'dist')
  };
}

function checkHealth(port, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const req = http.get(
      { hostname: '127.0.0.1', port, path: '/api/health', timeout: timeoutMs },
      (res) => {
        res.resume();
        resolve(res.statusCode >= 200 && res.statusCode < 400);
      }
    );
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForBackend(port, maxWaitMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    const ok = await checkHealth(port);
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 450));
  }
  return false;
}

function startBackendIfNeeded(port) {
  return new Promise(async (resolve, reject) => {
    // Reuse already-running local MediaVault server if healthy
    const alreadyUp = await checkHealth(port);
    if (alreadyUp) {
      spawnedByUs = false;
      return resolve(true);
    }

    const { backendDir, backendEntry, frontendDist } = getPaths();
    if (!fs.existsSync(backendEntry)) {
      return reject(new Error(`Backend entry not found at ${backendEntry}`));
    }

    const env = {
      ...process.env,
      PORT: String(port),
      NODE_ENV: app.isPackaged ? 'production' : (process.env.NODE_ENV || 'production'),
      FRONTEND_DIST_DIR: frontendDist
    };

    // Persist DB & user uploads in OS AppData when packaged so updates never wipe history
    if (app.isPackaged) {
      const userDataDir = app.getPath('userData');
      env.MEDIAVAULT_DATA_DIR = path.join(userDataDir, 'data', 'pglite_db');
      env.MEDIAVAULT_UPLOADS_DIR = path.join(userDataDir, 'uploads');
    }

    // Use bundled Electron runtime as Node when packaged (zero external Node.js needed!)
    const useElectronNode = app.isPackaged;
    const cmd = useElectronNode ? process.execPath : 'node';
    if (useElectronNode) {
      env.ELECTRON_RUN_AS_NODE = '1';
    }

    const stderrChunks = [];
    try {
      backendProcess = spawn(cmd, [backendEntry], {
        cwd: backendDir,
        env,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });
      spawnedByUs = true;

      backendProcess.stdout?.on('data', (d) => {
        if (!app.isPackaged) process.stdout.write(`[backend] ${d}`);
      });
      backendProcess.stderr?.on('data', (d) => {
        stderrChunks.push(d.toString());
        if (!app.isPackaged) process.stderr.write(`[backend] ${d}`);
      });
      backendProcess.on('error', (err) => reject(err));
      backendProcess.on('exit', (code) => {
        if (!isQuitting && code !== 0 && code !== null) {
          console.error(`Backend exited unexpectedly (code ${code}):`, stderrChunks.join(''));
        }
      });

      const ready = await waitForBackend(port, 45000);
      if (!ready) {
        return reject(new Error(`MediaVault backend failed to start on port ${port}.\n${stderrChunks.slice(-5).join('')}`));
      }
      resolve(true);
    } catch (err) {
      reject(err);
    }
  });
}

function stopBackend() {
  if (spawnedByUs && backendProcess && !backendProcess.killed) {
    try {
      backendProcess.kill('SIGTERM');
    } catch {}
    backendProcess = null;
  }
}

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 460,
    height: 360,
    frame: false,
    resizable: false,
    center: true,
    alwaysOnTop: true,
    backgroundColor: '#0c0714',
    icon: ICON_PATH,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
}

function createTray() {
  try {
    const img = nativeImage.createFromPath(ICON_PATH).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip('MediaVault Desktop');

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Open MediaVault',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          }
        }
      },
      {
        label: 'Reload',
        click: () => mainWindow?.reload()
      },
      { type: 'separator' },
      {
        label: 'Quit MediaVault',
        click: () => {
          isQuitting = true;
          stopBackend();
          app.quit();
        }
      }
    ]);
    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => {
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch (err) {
    console.warn('Tray init skipped:', err.message);
  }
}

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: 'MediaVault',
    backgroundColor: '#fcfaff',
    icon: ICON_PATH,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      spellcheck: true
    }
  });

  // Minimal clean native menu (View / Reload / DevTools / Fullscreen)
  const menu = Menu.buildFromTemplate([
    {
      label: 'MediaVault',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { role: 'resetZoom' },
        { type: 'separator' },
        { role: 'toggleDevTools' }
      ]
    }
  ]);
  Menu.setApplicationMenu(menu);

  // Grant microphone & media permissions for 6-language AI Copilot voice input
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = ['media', 'audioCapture', 'clipboard-read', 'clipboard-sanitized-write', 'notifications'];
    callback(allowed.includes(permission));
  });

  // Open external links in default system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(APP_URL) || url.startsWith('blob:') || url.startsWith('data:')) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Clear stale JS/CSS HTTP & Service Worker caches (preserves localStorage, login & DB history!)
  try {
    await session.defaultSession.clearCache();
    await session.defaultSession.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] });
  } catch (cacheErr) {
    console.warn('Cache cleanup skipped:', cacheErr.message);
  }

  // Auto-retry if initial load hits a transient error instead of leaving a white screen
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDesc, validatedURL) => {
    if (errorCode !== -3 && validatedURL?.startsWith(APP_URL)) {
      console.warn(`Desktop load failed (${errorCode}: ${errorDesc}), retrying...`);
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.loadURL(APP_URL);
        }
      }, 800);
    }
  });

  mainWindow.loadURL(APP_URL);
}

app.whenReady().then(async () => {
  createSplashWindow();
  try {
    await startBackendIfNeeded(DEFAULT_PORT);
    await createMainWindow();
    createTray();
  } catch (err) {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    dialog.showErrorBox(
      'MediaVault Startup Error',
      `${err.message}\n\nMake sure the project backend and frontend build are available.`
    );
    stopBackend();
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  stopBackend();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    stopBackend();
    app.quit();
  }
});
