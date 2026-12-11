const { app, BrowserWindow, protocol, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const SCHEME = 'app';
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

// Register a privileged custom scheme so IndexedDB, WebGL2, Service Workers,
// and root-relative "/src/assets/..." URLs behave identically to an HTTPS origin.
protocol.registerSchemesAsPrivileged([
  {
    scheme: SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;

function resolveDistPath(requestUrl) {
  const url = new URL(requestUrl);
  const rawPathname = decodeURIComponent(url.pathname);
  const normalized = path.normalize(rawPathname).replace(/^(\.\.(\/|\\|$))+/, '');
  const relativePath = normalized.replace(/^[/\\]+/, '') || 'index.html';
  const candidate = path.resolve(DIST_DIR, relativePath);

  // Strict containment check prevents path traversal outside dist/
  if (!candidate.startsWith(DIST_DIR + path.sep) && candidate !== DIST_DIR) {
    return path.join(DIST_DIR, 'index.html');
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }
  return path.join(DIST_DIR, 'index.html');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    title: 'Stratawild',
    backgroundColor: '#121614',
    icon: path.resolve(__dirname, '..', 'public', 'pwa-512x512.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webgl: true,
    },
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
      event.preventDefault();
    }
  });

  if (process.env.STRATAWILD_DEV_URL) {
    void mainWindow.loadURL(process.env.STRATAWILD_DEV_URL);
  } else {
    void mainWindow.loadURL(`${SCHEME}://stratawild/index.html`);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  protocol.handle(SCHEME, (request) => {
    const filePath = resolveDistPath(request.url);
    return net.fetch(pathToFileURL(filePath).toString());
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
