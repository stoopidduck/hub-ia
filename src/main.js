const { app, BrowserWindow, WebContentsView, ipcMain, session, shell, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const SERVICES = require('./services');

const SIDEBAR_WIDTH = 68;

// User-Agent de Chrome normal (sin "Electron") para que Google/Microsoft permitan iniciar sesión.
const CHROME_VERSION = process.versions.chrome;
const USER_AGENT = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROME_VERSION} Safari/537.36`;
app.userAgentFallback = USER_AGENT;

// Dominios que se abren dentro de la app (login/OAuth). El resto va al navegador del sistema.
const IN_APP_HOSTS = [
  'claude.ai', 'anthropic.com',
  'chatgpt.com', 'openai.com',
  'gemini.google.com', 'google.com', 'accounts.google.com', 'gstatic.com', 'googleusercontent.com',
  'copilot.microsoft.com', 'microsoft.com', 'live.com', 'microsoftonline.com', 'bing.com', 'msn.com',
  'appleid.apple.com', 'apple.com',
];

function isInAppUrl(url) {
  if (!url || url === 'about:blank') return true;
  try {
    const host = new URL(url).hostname;
    return IN_APP_HOSTS.some((h) => host === h || host.endsWith('.' + h));
  } catch {
    return false;
  }
}

// ---------- estado persistente (última pestaña, tamaño ventana) ----------
const statePath = () => path.join(app.getPath('userData'), 'state.json');
function loadState() {
  try { return JSON.parse(fs.readFileSync(statePath(), 'utf8')); } catch { return {}; }
}
function saveState(patch) {
  const s = { ...loadState(), ...patch };
  try { fs.writeFileSync(statePath(), JSON.stringify(s)); } catch {}
}

// ---------- app ----------
let win;
const views = new Map(); // id -> WebContentsView
let activeId = null;

function setupSession(service) {
  const ses = session.fromPartition(`persist:${service.id}`);
  ses.setUserAgent(USER_AGENT);
  // Micrófono (modo voz), portapapeles, notificaciones, pantalla completa
  const allowed = new Set(['media', 'clipboard-read', 'clipboard-sanitized-write', 'notifications', 'fullscreen', 'mediaKeySystem']);
  ses.setPermissionRequestHandler((_wc, permission, cb) => cb(allowed.has(permission)));
  return ses;
}

function attachCommonHandlers(wc, service) {
  // Ventanas emergentes: login en la app, el resto en el navegador
  wc.setWindowOpenHandler(({ url }) => {
    if (isInAppUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520, height: 720, parent: win, autoHideMenuBar: true,
          webPreferences: { partition: `persist:${service.id}` },
        },
      };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  wc.on('did-create-window', (child) => {
    child.webContents.setUserAgent(USER_AGENT);
    attachCommonHandlers(child.webContents, service);
  });

  // Menú contextual básico
  wc.on('context-menu', (_e, p) => {
    const items = [];
    if (p.linkURL) {
      items.push({ label: 'Abrir enlace en el navegador', click: () => shell.openExternal(p.linkURL) });
      items.push({ label: 'Copiar enlace', click: () => require('electron').clipboard.writeText(p.linkURL) });
      items.push({ type: 'separator' });
    }
    if (p.misspelledWord && p.dictionarySuggestions.length) {
      p.dictionarySuggestions.slice(0, 5).forEach((s) =>
        items.push({ label: s, click: () => wc.replaceMisspelling(s) }));
      items.push({ type: 'separator' });
    }
    items.push(
      { label: 'Cortar', role: 'cut', enabled: p.editFlags.canCut },
      { label: 'Copiar', role: 'copy', enabled: p.editFlags.canCopy },
      { label: 'Pegar', role: 'paste', enabled: p.editFlags.canPaste },
      { label: 'Seleccionar todo', role: 'selectAll' },
      { type: 'separator' },
      { label: 'Atrás', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      { label: 'Recargar', click: () => wc.reload() },
    );
    Menu.buildFromTemplate(items).popup();
  });
}

function getOrCreateView(id) {
  if (views.has(id)) return views.get(id);
  const service = SERVICES.find((s) => s.id === id);
  setupSession(service);
  const view = new WebContentsView({
    webPreferences: {
      partition: `persist:${service.id}`,
      contextIsolation: true,
      sandbox: true,
      spellcheck: true,
    },
  });
  view.setBackgroundColor('#1e1e1e');
  attachCommonHandlers(view.webContents, service);
  view.webContents.loadURL(service.url);
  views.set(id, view);
  return view;
}

function layout() {
  if (!win || !activeId) return;
  const [w, h] = win.getContentSize();
  const view = views.get(activeId);
  if (view) view.setBounds({ x: SIDEBAR_WIDTH, y: 0, width: Math.max(0, w - SIDEBAR_WIDTH), height: h });
}

function selectService(id) {
  if (!SERVICES.some((s) => s.id === id)) return;
  const view = getOrCreateView(id);
  for (const [vid, v] of views) v.setVisible(vid === id);
  if (!win.contentView.children.includes(view)) win.contentView.addChildView(view);
  activeId = id;
  layout();
  view.webContents.focus();
  win.webContents.send('active-changed', id);
  win.setTitle(`Hub IA — ${SERVICES.find((s) => s.id === id).name}`);
  saveState({ lastService: id });
}

function goHome(id) {
  const s = SERVICES.find((x) => x.id === id);
  if (!s) return;
  selectService(id);
  views.get(id).webContents.loadURL(s.url);
}

function activeWC() {
  return activeId && views.get(activeId)?.webContents;
}

async function logout(id) {
  const service = SERVICES.find((s) => s.id === id);
  const { response } = await dialog.showMessageBox(win, {
    type: 'warning',
    buttons: ['Cancelar', 'Cerrar sesión'],
    defaultId: 0, cancelId: 0,
    title: 'Cerrar sesión',
    message: `¿Borrar la sesión y los datos guardados de ${service.name}?`,
  });
  if (response !== 1) return;
  await session.fromPartition(`persist:${id}`).clearStorageData();
  const view = views.get(id);
  if (view) view.webContents.loadURL(service.url);
}

function createWindow() {
  const state = loadState();
  win = new BrowserWindow({
    width: state.width || 1300,
    height: state.height || 850,
    minWidth: 700,
    minHeight: 500,
    title: 'Hub IA',
    backgroundColor: '#161616',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
    },
  });
  if (state.maximized) win.maximize();
  Menu.setApplicationMenu(null);

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('resize', layout);
  win.on('maximize', layout);
  win.on('unmaximize', layout);
  win.on('close', () => {
    const [width, height] = win.getSize();
    saveState(win.isMaximized() ? { maximized: true } : { width, height, maximized: false });
  });

  win.webContents.once('did-finish-load', () => {
    const initial = SERVICES.some((s) => s.id === state.lastService) ? state.lastService : SERVICES[0].id;
    selectService(initial);
  });

  // Atajos de teclado (funcionan con el foco en cualquier vista)
  const handleKeys = (event, input) => {
    if (input.type !== 'keyDown') return;
    const ctrl = input.control || input.meta;
    if (ctrl && /^[1-9]$/.test(input.key)) {
      const s = SERVICES[Number(input.key) - 1];
      if (s) { selectService(s.id); event.preventDefault(); }
    } else if (ctrl && input.key.toLowerCase() === 'r') {
      activeWC()?.reload(); event.preventDefault();
    } else if (input.key === 'F5') {
      activeWC()?.reload(); event.preventDefault();
    } else if (input.alt && input.key === 'ArrowLeft') {
      const wc = activeWC(); if (wc?.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
      event.preventDefault();
    } else if (input.key === 'F12') {
      activeWC()?.toggleDevTools(); event.preventDefault();
    } else if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen()); event.preventDefault();
    }
  };
  win.webContents.on('before-input-event', handleKeys);
  app.on('web-contents-created', (_e, wc) => wc.on('before-input-event', handleKeys));
}

ipcMain.handle('get-services', () => SERVICES);
ipcMain.on('select', (_e, id) => selectService(id));
ipcMain.on('reload', (_e, id) => views.get(id)?.webContents.reload());
ipcMain.on('context', (_e, id) => {
  Menu.buildFromTemplate([
    { label: 'Ir al inicio', click: () => goHome(id) },
    { label: 'Recargar', click: () => views.get(id)?.webContents.reload() },
    { type: 'separator' },
    { label: 'Cerrar sesión / borrar datos…', click: () => logout(id) },
    { type: 'separator' },
    { label: 'Acerca de Hub IA', click: () => dialog.showMessageBox(win, {
      type: 'info', title: 'Acerca de Hub IA', buttons: ['Cerrar'],
      message: `Hub IA ${app.getVersion()}`,
      detail: 'Claude, ChatGPT, Gemini y Copilot en una sola aplicación.\n\nCopyright © 2026 stoopiDEV',
    }) },
  ]).popup({ window: win });
});

// Una sola instancia
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
}
