import {
  app,
  BaseWindow,
  WebContentsView,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  net as enet,
  Notification,
  powerMonitor,
  powerSaveBlocker,
  safeStorage,
  screen,
  session,
  shell,
  Tray,
} from "electron";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { translator } from "../offline/i18n.js";
import { contextMenuItems, freeFileName, isNewer, nextZoom, restoreBounds, shortcutFor, ZOOMS } from "./desktop.js";
import { createHub, HUB_PORT, lanAddresses } from "./hub.js";
import { isVirtualPrinter } from "./escpos.js";
import { deliver, systemPrinters } from "./printer.js";
import { createStore } from "./store.js";
import { createSync } from "./sync.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const DEFAULT_SERVER = process.env.SPOTIHOTEL_URL ?? "https://spotihotel.ir";
const BAR_H = 48;
/** The website is asked for a newer version of this app at start-up, then every six hours. */
const UPDATE_EVERY = 6 * 3600_000;
const isMac = process.platform === "darwin";
const ICON = path.join(root, "build", "icon.png");
const UUID = /\/dashboard\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/;

// A separate data folder (tests, or two restaurants on one PC).
if (process.env.SPOTIHOTEL_DATA) app.setPath("userData", process.env.SPOTIHOTEL_DATA);
if (!app.requestSingleInstanceLock()) app.quit();
// Windows shows notifications only for an app with this id (the installer's appId).
if (process.platform === "win32") app.setAppUserModelId("ir.spotihotel.desktop");

// Guests' data (front desk copy) is sealed with the system's key store: DPAPI, macOS Keychain.
const store = createStore(path.join(app.getPath("userData"), "data"), {
  seal: (text) => (app.isReady() && safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(text) : null),
  unseal: (data) => safeStorage.decryptString(data),
});
let config = { serverUrl: DEFAULT_SERVER, localPrinters: [], ...store.read("config", {}) };
// Older versions could pick OneNote / "Print to PDF" as the ticket printer: drop them.
config.localPrinters = (config.localPrinters ?? []).filter((p) => !isVirtualPrinter(p.system));
store.write("config", config);
const saveConfig = (patch) => {
  config = { ...config, ...patch };
  store.write("config", config);
  pushState();
};
const log = (...a) => console.log(new Date().toISOString(), ...a);

let win = null;
let bar = null;
let content = null;
let hubPort = HUB_PORT;
/** "site" (the website) | "local" (offline screens) | "setup" | "settings" */
let mode = "setup";
let toast = null;
/** History and loading of the main view, for the bar's back / forward / reload buttons. */
let nav = { canBack: false, canForward: false, loading: false };
/** A newer version offered by the website: { version, state, progress }. */
let update = null;
let updateCheck = { at: 0, result: null };
let updateUrl = null;
/** The last file saved from the website (an export, an invoice). */
let download = null;
let tray = null;
/** Set when the app really quits: until then, closing the window only hides it (Windows). */
let quitting = false;
let openAtLogin = false;

const hub = createHub({
  store,
  staticDir: path.join(root, "offline"),
  appDir: path.join(root, "setup"),
  deliver: (printer, ticket) =>
    deliver(printer, ticket, { rtl: ["fa", "ar"].includes(hub.snapshot?.restaurant.defaultLocale ?? "fa") }),
  localPrinters: () => config.localPrinters ?? [],
  log,
});

const sync = createSync({
  hub,
  version: app.getVersion(),
  getConfig: () => config,
  log,
  fetchImpl: (url, init) => enet.fetch(url, init),
  onChange(e) {
    // Hotels fall back to the front desk copy; a restaurant to its till.
    if (e.online === false && mode === "site") showLocal(isHotel() ? "#/frontdesk" : "");
    if (e.online === false) notify(tr("notifOffline"), isHotel() ? tr("notifOfflineBody") : tr("offlineLong"));
    if (e.synced) flash("synced", { n: e.synced });
    if (e.online === true) {
      flash("online");
      notify(tr("notifOnline"), e.synced ? tr("toastSynced", { n: e.synced }) : "");
    }
    if (e.revoked) {
      hub.setFrontdesk(null);
      saveConfig({ deviceToken: null, deviceId: null });
      flash("revoked");
    }
    pushState();
  },
});

// ─── Views ───────────────────────────────────────────────────────────────────

const isHotel = () => hub.snapshot?.restaurant.kind === "hotel";
const locale = () => hub.snapshot?.restaurant.defaultLocale ?? config.locale ?? "fa";
const tr = (key, values) => translator(locale())(key, values);
const base = () => config.serverUrl.replace(/\/+$/, "");

/** `screen` is a hash route ("#/kitchen"); the key logs this PC in once (cookie). */
const localUrl = (screen = "") => `http://127.0.0.1:${hubPort}/?k=${hub.ownKey}${screen}`;
const siteUrl = () => `${config.serverUrl.replace(/\/+$/, "")}/dashboard/${config.restaurantId ?? ""}`;

/** Shared by the keyboard, the right-click menu, the bar and the macOS menu. */
function run(action) {
  const wc = content?.webContents;
  if (!wc || wc.isDestroyed()) return;
  const history = wc.navigationHistory;
  switch (action) {
    case "back":
      if (history.canGoBack()) history.goBack();
      break;
    case "forward":
      if (history.canGoForward()) history.goForward();
      break;
    case "reload":
      wc.reload();
      break;
    case "hardReload":
      wc.reloadIgnoringCache();
      break;
    case "zoomIn":
    case "zoomOut":
    case "zoomReset":
      setZoom(nextZoom(config.zoom, action === "zoomIn" ? 1 : action === "zoomOut" ? -1 : 0));
      break;
    case "print":
      wc.print({}, () => {});
      break;
    case "fullscreen":
      win?.setFullScreen(!win.isFullScreen());
      break;
  }
}

/** The text size, the same on the website and on the local screens; kept across restarts. */
function setZoom(z) {
  config = { ...config, zoom: ZOOMS.includes(z) ? z : 1 };
  store.write("config", config);
  applyZoom();
  pushState();
}
function applyZoom() {
  const wc = content?.webContents;
  if (wc && !wc.isDestroyed()) wc.setZoomFactor(config.zoom ?? 1);
}

function updateNav() {
  const wc = content?.webContents;
  if (!wc || wc.isDestroyed()) return;
  const next = {
    canBack: wc.navigationHistory.canGoBack(),
    canForward: wc.navigationHistory.canGoForward(),
    loading: wc.isLoading(),
  };
  if (next.canBack === nav.canBack && next.canForward === nav.canForward && next.loading === nav.loading) return;
  nav = next;
  pushState();
}

/** What the main view shows, from its address (back / forward may cross between the two). */
function modeFor(url) {
  const local = `http://127.0.0.1:${hubPort}/`;
  if (url.startsWith(`${local}_app/settings`)) return "settings";
  if (url.startsWith(`${local}_app/`)) return "setup";
  if (url.startsWith(local)) return "local";
  if (url.startsWith(config.serverUrl)) return config.deviceToken ? "site" : "setup";
  return mode;
}

/** A system notification, when the window is hidden or another program is in front. */
function notify(title, body = "", always = false) {
  try {
    if (!Notification.isSupported()) return;
    if (!always && win && win.isVisible() && win.isFocused()) return;
    const n = new Notification({ title, body, icon: ICON });
    n.on("click", showWindow);
    n.show();
  } catch (e) {
    log(`notification: ${e.message}`);
  }
}

function showWindow() {
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

// ─── Tray (Windows, Linux): the app keeps the hub and the copies running when closed ─────

let traySig = "";
function setupTray() {
  if (isMac || tray) return;
  try {
    const img = nativeImage.createFromPath(ICON);
    const icon = img.resize({ width: 16, height: 16, quality: "best" });
    icon.addRepresentation({ scaleFactor: 2, buffer: img.resize({ width: 32, height: 32, quality: "best" }).toPNG() });
    tray = new Tray(icon);
    tray.on("click", showWindow);
    tray.on("double-click", showWindow);
    refreshTray();
  } catch (e) {
    log(`tray: ${e.message}`);
    tray = null;
  }
}
function refreshTray() {
  if (!tray) return;
  const online = hub.status.online;
  const sig = [locale(), online, config.deviceToken ? 1 : 0, isHotel(), config.restaurantName].join("|");
  if (sig === traySig) return;
  traySig = sig;
  tray.setToolTip(
    ["Spotihotel", config.restaurantName, config.deviceToken ? (online ? tr("online") : tr("offline")) : null]
      .filter(Boolean)
      .join(" · "),
  );
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: tr("trayOpen"), click: showWindow },
      ...(config.deviceToken && isHotel()
        ? [
            {
              label: tr("localHotel"),
              click: () => {
                showWindow();
                showLocal("#/frontdesk");
              },
            },
          ]
        : []),
      { type: "separator" },
      {
        label: tr("trayQuit"),
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
}

/** macOS: the shortcuts live in the menu bar (Windows and Linux: before-input-event). */
let menuLocale = "";
function buildMenu() {
  if (!isMac) {
    if (menuLocale !== "none") Menu.setApplicationMenu(null);
    menuLocale = "none";
    return;
  }
  if (menuLocale === locale()) return;
  menuLocale = locale();
  const item = (label, accelerator, action) => ({ label: tr(label), accelerator, click: () => run(action) });
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: "appMenu" },
      { role: "editMenu" },
      {
        label: tr("menuView"),
        submenu: [
          item("navReload", "CmdOrCtrl+R", "reload"),
          item("navBack", "Cmd+[", "back"),
          item("navForward", "Cmd+]", "forward"),
          { type: "separator" },
          item("zoomIn", "CmdOrCtrl+Plus", "zoomIn"),
          item("zoomOut", "CmdOrCtrl+-", "zoomOut"),
          item("zoomReset", "CmdOrCtrl+0", "zoomReset"),
          { type: "separator" },
          item("ctxPrint", "CmdOrCtrl+P", "print"),
          { role: "togglefullscreen" },
        ],
      },
      { role: "windowMenu" },
    ]),
  );
}

// ─── Updates: the website says which version is out; the installer comes from its mirror ──

async function checkUpdate() {
  try {
    const res = await Promise.race([
      enet.fetch(`${base()}/api/v1/desktop/latest`, { headers: { "x-app-version": app.getVersion() } }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 15_000)),
    ]);
    if (!res.ok) throw new Error(`latest ${res.status}`);
    const { version } = await res.json();
    const newer = isNewer(version, app.getVersion());
    updateCheck = { at: Date.now(), result: version ? (newer ? "available" : "latest") : "unknown" };
    if (newer && update?.version !== version) {
      update = { version, state: "available", progress: 0 };
      notify(tr("updateAvailable", { v: version }), tr("updateNotifBody"));
    }
  } catch (e) {
    updateCheck = { at: Date.now(), result: "unknown" };
    log(`update check: ${e.message}`);
  }
  pushState();
  return updateCheck.result;
}

function installUpdate() {
  if (!update || update.state === "downloading") return;
  const platform = process.platform === "win32" ? "windows" : isMac ? "mac" : null;
  if (!platform) return void shell.openExternal(`${base()}/desktop`);
  update = { ...update, state: "downloading", progress: 0 };
  updateUrl = `${base()}/api/v1/download/${platform}`;
  session.defaultSession.downloadURL(updateUrl);
  pushState();
}

/** Downloads: the update into a temporary folder; the website's files into Downloads. */
function onDownload(_e, item) {
  if (updateUrl && item.getURLChain()[0] === updateUrl) {
    updateUrl = null;
    const dir = path.join(app.getPath("temp"), "Spotihotel-update");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, path.basename(item.getFilename() || (isMac ? "Spotihotel-mac.dmg" : "Spotihotel-Setup.exe")));
    item.setSavePath(file);
    item.on("updated", () => {
      const total = item.getTotalBytes();
      const progress = total ? Math.floor((item.getReceivedBytes() / total) * 100) : 0;
      if (progress === update?.progress) return;
      update = { ...update, progress };
      pushState();
    });
    item.once("done", (_ev, st) => {
      if (st !== "completed") {
        update = { ...update, state: "failed" };
        return pushState();
      }
      update = { ...update, state: "opened", progress: 100 };
      pushState();
      void shell.openPath(file).then((err) => {
        if (err) {
          log(`update: ${err}`);
          update = { ...update, state: "failed" };
          return pushState();
        }
        // Windows: the installer replaces the app, which must be closed for it.
        if (process.platform === "win32") {
          setTimeout(() => {
            quitting = true;
            app.quit();
          }, 1500);
        }
      });
    });
    return;
  }
  // Like a browser: straight into Downloads, never over an existing file.
  const dir = app.getPath("downloads");
  fs.mkdirSync(dir, { recursive: true });
  const file = freeFileName(dir, item.getFilename(), fs.existsSync);
  item.setSavePath(file);
  item.once("done", (_ev, st) => {
    if (st !== "completed") return;
    download = { name: path.basename(file), path: file, at: Date.now() };
    pushState();
  });
}

function layout() {
  if (!win) return;
  const { width, height } = win.getContentBounds();
  bar.setBounds({ x: 0, y: 0, width, height: BAR_H });
  content.setBounds({ x: 0, y: BAR_H, width, height: Math.max(0, height - BAR_H) });
}

function showSite() {
  mode = "site";
  void content.webContents.loadURL(config.lastUrl?.startsWith(config.serverUrl) ? config.lastUrl : siteUrl());
  pushState();
}
function showLocal(screen = "") {
  mode = "local";
  void content.webContents.loadURL(localUrl(screen));
  pushState();
}
/** First run: straight to the website's sign-in page (the address is rarely changed). */
function showSetup() {
  mode = "setup";
  void content.webContents.loadURL(`${config.serverUrl.replace(/\/+$/, "")}/login`);
  pushState();
}
/** The website could not be reached: offer to check its address. */
function showServerSetup() {
  mode = "setup";
  void content.webContents.loadURL(`http://127.0.0.1:${hubPort}/_app/index.html`);
  pushState();
}
function showSettings() {
  mode = "settings";
  void content.webContents.loadURL(`http://127.0.0.1:${hubPort}/_app/settings.html`);
  pushState();
}

function flash(key, values = {}) {
  toast = { key, values, at: Date.now() };
  pushState();
}

function state() {
  return {
    mode,
    linked: !!config.deviceToken,
    serverUrl: config.serverUrl,
    restaurantName: config.restaurantName ?? null,
    deviceName: config.deviceName ?? os.hostname(),
    status: hub.status,
    pairCode: hub.pairCode,
    addresses: lanAddresses().map((a) => `http://${a}:${hubPort}`),
    localPrinters: config.localPrinters ?? [],
    stations: hub.snapshot?.stations ?? [],
    locale: hub.snapshot?.restaurant.defaultLocale ?? config.locale ?? "fa",
    hotel: isHotel(),
    frontdeskAt: hub.frontdesk?.generatedAt ?? null,
    version: app.getVersion(),
    toast,
    nav,
    zoom: config.zoom ?? 1,
    update,
    updateCheck,
    download,
    platform: process.platform,
    openAtLogin,
    background: config.background !== false,
    tray: !!tray,
  };
}
function pushState() {
  const s = state();
  for (const v of [bar, content]) if (v && !v.webContents.isDestroyed()) v.webContents.send("state", s);
  if (win && !win.isDestroyed()) win.setTitle(config.restaurantName ? `Spotihotel · ${config.restaurantName}` : "Spotihotel");
  refreshTray();
  buildMenu();
}

/** After the manager signs in on the website: link this PC to the restaurant. */
async function link(restaurantId) {
  const name = config.deviceName ?? os.hostname();
  const res = await session.defaultSession.fetch(`${config.serverUrl.replace(/\/+$/, "")}/api/v1/offline/devices`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ restaurantId, name: name.slice(0, 60) }),
  });
  if (res.status === 403) throw new Error("forbidden");
  if (!res.ok) throw new Error(`link ${res.status}`);
  const { device, restaurant } = await res.json();
  saveConfig({
    deviceToken: device.token,
    deviceId: device.id,
    deviceName: device.name,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
  });
  // A reception or till PC: back on its own after a restart or a power cut.
  app.setLoginItemSettings({ openAtLogin: true });
  openAtLogin = true;
  await sync.refreshSnapshot().catch((e) => log(`snapshot: ${e.message}`));
  sync.start();
  flash("linked", { name: restaurant.name });
}

function createWindow() {
  // Reopens where it was; the first time, full screen size (the reception's main tool).
  const saved = restoreBounds(
    config.window,
    screen.getAllDisplays().map((d) => d.workArea),
  );
  win = new BaseWindow({
    ...(saved ?? { width: 1360, height: 860 }),
    minWidth: 380,
    minHeight: 560,
    title: "Spotihotel",
    backgroundColor: "#0f1a31",
    icon: ICON,
    autoHideMenuBar: true,
    show: false,
  });
  if (!config.window || config.window.maximized) win.maximize();
  win.show();
  const prefs = {
    preload: path.join(here, "preload.cjs"),
    contextIsolation: true,
    sandbox: true,
  };
  bar = new WebContentsView({ webPreferences: prefs });
  // The website runs without any access to this PC; the local screens get the small bridge.
  content = new WebContentsView({ webPreferences: { preload: path.join(here, "preload.cjs"), contextIsolation: true, sandbox: true } });
  win.contentView.addChildView(content);
  win.contentView.addChildView(bar);
  layout();
  let saveTimer = null;
  const rememberWindow = () => {
    clearTimeout(saveTimer);
    if (!win || win.isDestroyed() || win.isMinimized() || win.isFullScreen() || !win.isVisible()) return;
    config = { ...config, window: { ...win.getNormalBounds(), maximized: win.isMaximized() } };
    store.write("config", config);
  };
  const saveWindow = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(rememberWindow, 600);
  };
  win.on("resize", () => {
    layout();
    saveWindow();
  });
  for (const e of ["move", "maximize", "unmaximize"]) win.on(e, saveWindow);
  win.on("close", (e) => {
    rememberWindow();
    // A linked PC keeps serving the tablets and keeping its copies: closing hides it in the tray.
    if (quitting || isMac || !tray || !config.deviceToken || config.background === false) return;
    e.preventDefault();
    win.hide();
    if (!config.backgroundHintShown) {
      config = { ...config, backgroundHintShown: true };
      store.write("config", config);
      notify(tr("bgTitle"), tr("bgBody"), true);
    }
  });
  // Windows is shutting down or the user logs off: let the window close.
  win.on("session-end", () => (quitting = true));
  win.on("closed", () => (win = null));
  // The mouse's back / forward buttons (Windows, Linux).
  win.on("app-command", (_e, cmd) => {
    if (cmd === "browser-backward") run("back");
    if (cmd === "browser-forward") run("forward");
  });
  void bar.webContents.loadURL(`http://127.0.0.1:${hubPort}/_app/bar.html`);

  const wc = content.webContents;
  if (!isMac) {
    const onKey = (e, input) => {
      const action = shortcutFor(input);
      if (!action) return;
      e.preventDefault();
      run(action);
    };
    wc.on("before-input-event", onKey);
    bar.webContents.on("before-input-event", onKey);
  }
  // Ctrl + mouse wheel: the same text sizes as the keyboard.
  wc.on("zoom-changed", (_e, dir) => run(dir === "in" ? "zoomIn" : "zoomOut"));
  wc.on("context-menu", (_e, p) => {
    const handlers = {
      replace: (text) => wc.replaceMisspelling(text),
      addWord: () => wc.session.addWordToSpellCheckerDictionary(p.misspelledWord),
      openLink: () => shell.openExternal(p.linkURL),
      copyLink: () => clipboard.writeText(p.linkURL),
      copyImage: () => wc.copyImageAt(p.x, p.y),
      saveImage: () => wc.downloadURL(p.srcURL),
      cut: () => wc.cut(),
      copy: () => wc.copy(),
      paste: () => wc.paste(),
      selectAll: () => wc.selectAll(),
    };
    const template = contextMenuItems(p, nav).map((i) =>
      i === "-"
        ? { type: "separator" }
        : {
            label: i.text ?? tr(i.label),
            enabled: i.enabled !== false,
            click: () => (handlers[i.id] ? handlers[i.id](i.text) : run(i.id)),
          },
    );
    Menu.buildFromTemplate(template).popup({ window: win });
  });
  wc.on("did-start-loading", updateNav);
  wc.on("did-stop-loading", updateNav);
  // A crashed page comes back by itself instead of leaving a blank window.
  for (const view of [bar, content]) {
    view.webContents.on("render-process-gone", (_e, d) => {
      log(`page gone: ${d.reason}`);
      if (d.reason === "clean-exit") return;
      setTimeout(() => {
        if (!view.webContents.isDestroyed()) view.webContents.reload();
      }, 1000);
    });
  }
  wc.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(config.serverUrl) || url.startsWith(`http://127.0.0.1:${hubPort}`)) {
      void wc.loadURL(url);
    } else void shell.openExternal(url);
    return { action: "deny" };
  });
  wc.on("did-navigate", (_e, url) => {
    applyZoom();
    onNavigate(url);
  });
  wc.on("did-navigate-in-page", (_e, url, isMain) => isMain && onNavigate(url));
  wc.on("did-fail-load", (_e, code, _desc, url, isMain) => {
    if (!isMain || code === -3 || !url.startsWith(config.serverUrl)) return;
    // Not linked yet: offer to check the website's address.
    if (!config.deviceToken) return showServerSetup();
    // The website did not answer (also after "back" from the local screens): go on with them.
    hub.setStatus({ online: false });
    showLocal(isHotel() ? "#/frontdesk" : "");
  });

  if (config.deviceToken) showSite();
  else showSetup();
}

let asked = false;
function onNavigate(url) {
  const next = modeFor(url);
  if (next !== mode) mode = next;
  updateNav();
  if (mode === "site" && url.startsWith(config.serverUrl)) saveConfig({ lastUrl: url });
  const m = UUID.exec(url);
  if (!config.deviceToken && m && url.startsWith(config.serverUrl) && !asked) {
    asked = true;
    void dialog
      .showMessageBox({
        type: "question",
        buttons: ["OK", "×"],
        defaultId: 0,
        message: "Spotihotel",
        detail:
          "Activer ce PC pour cet établissement ? (copie de secours de la réception, caisse hors ligne, impression locale)\nاین کامپیوتر برای این هتل فعال شود؟ (نسخهٔ پشتیبان پذیرش، صندوق آفلاین، چاپ محلی)",
      })
      .then(async ({ response }) => {
        if (response !== 0) return;
        try {
          await link(m[1]);
          mode = "site";
          pushState();
        } catch (e) {
          asked = false;
          flash(e.message === "forbidden" ? "forbidden" : "linkFailed");
        }
      });
  }
}

// ─── Bridge for the bar, setup and local screens ─────────────────────────────

/** Only this PC's own pages may drive the app (never the website or a phone). */
function trusted(e) {
  const url = e.senderFrame?.url ?? "";
  return url.startsWith(`http://127.0.0.1:${hubPort}/`);
}

ipcMain.handle("state", (e) => (trusted(e) ? state() : null));
ipcMain.handle("action", async (e, name, arg) => {
  if (!trusted(e)) throw new Error("forbidden");
  switch (name) {
    case "site":
      return config.deviceToken ? showSite() : showSetup();
    case "nav":
      return run(String(arg));
    case "setZoom":
      return setZoom(Number(arg));
    case "checkUpdate":
      await checkUpdate();
      return state();
    case "installUpdate":
      return installUpdate();
    case "openDownload":
      if (download) await shell.openPath(download.path);
      return;
    case "showDownload":
      if (download) shell.showItemInFolder(download.path);
      return;
    case "dismissDownload":
      download = null;
      return pushState();
    case "setStartAtLogin":
      app.setLoginItemSettings({ openAtLogin: !!arg });
      openAtLogin = app.getLoginItemSettings().openAtLogin || (!!arg && process.platform === "linux");
      return pushState();
    case "setBackground":
      return saveConfig({ background: !!arg });
    case "local":
      return showLocal(typeof arg === "string" ? arg : isHotel() ? "#/frontdesk" : "");
    case "settings":
      return showSettings();
    case "sync":
      await sync.now();
      return state();
    case "newCode":
      hub.newPairCode();
      return pushState();
    case "unpairAll":
      hub.unpairAll();
      return pushState();
    case "setServer": {
      const url = String(arg ?? "").trim().replace(/\/+$/, "");
      if (!/^https?:\/\/[^\s]+$/.test(url)) throw new Error("invalid_url");
      saveConfig({ serverUrl: url });
      return state();
    }
    case "login":
      mode = "setup";
      void content.webContents.loadURL(`${config.serverUrl.replace(/\/+$/, "")}/login`);
      return pushState();
    case "setDeviceName":
      return saveConfig({ deviceName: String(arg ?? "").slice(0, 60) || os.hostname() });
    case "systemPrinters":
      return systemPrinters(content.webContents);
    case "setLocalPrinters": {
      const list = Array.isArray(arg) ? arg : [];
      return saveConfig({
        localPrinters: list.slice(0, 6).map((p, i) => ({
          id: `local-${i}`,
          name: String(p.name ?? p.system ?? "PC").slice(0, 60),
          system: p.system ? String(p.system) : undefined,
          host: p.system ? undefined : String(p.host ?? ""),
          port: Number(p.port) || 9100,
          paperMm: Number(p.paperMm) === 58 ? 58 : 80,
          target: ["cashier", "station", "all"].includes(p.target) ? p.target : "all",
          stationId: p.stationId ?? null,
          copies: Math.min(5, Math.max(1, Number(p.copies) || 1)),
        })),
      });
    }
    case "testPrint": {
      const p = (config.localPrinters ?? [])[Number(arg)];
      if (!p) throw new Error("not_found");
      await deliver(p, {
        kind: "kitchen",
        restaurant: config.restaurantName ?? "Spotihotel",
        title: "Test",
        number: "✓",
        where: p.name,
        time: new Date().toLocaleTimeString(),
        offline: "Spotihotel",
        lines: [{ quantity: 1, name: "چاپ آزمایشی · Test", options: [], note: null }],
      });
      return true;
    }
    case "unlink": {
      const { response } = await dialog.showMessageBox({
        type: "warning",
        buttons: ["OK", "×"],
        defaultId: 1,
        message: "Spotihotel",
        detail: hub.pending().length
          ? "Des commandes hors ligne ne sont pas encore envoyées. Délier quand même ?\nسفارش‌های آفلاین هنوز ارسال نشده‌اند. با این حال جدا شود؟"
          : "Délier ce PC de l'établissement ? La copie de la réception sera effacée.\nاین کامپیوتر از هتل جدا شود؟ نسخهٔ پشتیبان پذیرش پاک می‌شود.",
      });
      if (response !== 0) return state();
      sync.stop();
      hub.setFrontdesk(null);
      saveConfig({ deviceToken: null, deviceId: null, restaurantId: null, restaurantName: null, lastUrl: null });
      showSetup();
      return state();
    }
    default:
      throw new Error("unknown_action");
  }
});

// ─── App ─────────────────────────────────────────────────────────────────────

app.on("second-instance", showWindow);

app.whenReady().then(async () => {
  openAtLogin = app.getLoginItemSettings().openAtLogin;
  buildMenu();
  session.defaultSession.on("will-download", onDownload);
  powerMonitor.on("shutdown", () => (quitting = true));
  // The hub must survive the screen saver: tablets and the kitchen depend on it.
  powerSaveBlocker.start("prevent-app-suspension");
  for (let port = HUB_PORT; port < HUB_PORT + 10; port++) {
    try {
      hubPort = await hub.listen(port);
      break;
    } catch (e) {
      log(`hub port ${port}: ${e.message}`);
    }
  }
  createWindow();
  setupTray();
  if (config.deviceToken) sync.start();
  setTimeout(() => void checkUpdate(), 20_000);
  setInterval(() => void checkUpdate(), UPDATE_EVERY);
  if (process.env.SPOTIHOTEL_SMOKE) void smoke(process.env.SPOTIHOTEL_SMOKE);
});

/** Test run: screenshots of the bar and each screen, then quit. */
async function smoke(dir) {
  const fs = await import("node:fs");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = async (name) => {
    await wait(2500);
    const [b, c] = await Promise.all([bar.webContents.capturePage(), content.webContents.capturePage()]);
    fs.writeFileSync(path.join(dir, `${name}-bar.png`), b.toPNG());
    fs.writeFileSync(path.join(dir, `${name}.png`), c.toPNG());
    log(`smoke ${name}: ${content.webContents.getURL()}`);
  };
  await shot(mode);
  if (process.env.SPOTIHOTEL_SMOKE_ORDER && hub.snapshot) {
    // A real order through the hub: kitchen tickets and the paid receipt go to the printers.
    const dishes = hub.snapshot.products.filter((p) => p.isAvailable && !p.optionGroups.some((g) => g.minSelect > 0));
    hub._createOrder({
      channel: "dine_in",
      tableId: hub.snapshot.tables[0]?.id,
      note: "تست چاپ آفلاین",
      lines: [
        { productId: dishes[0].id, quantity: 2, note: "بدون پیاز" },
        { productId: dishes[1].id, quantity: 1 },
      ],
      payment: { provider: "cash", tenderedCents: null },
    });
    await wait(6000);
  }
  for (const screen of (process.env.SPOTIHOTEL_SMOKE_SCREENS ?? "").split(",").filter(Boolean)) {
    if (screen === "settings") showSettings();
    else if (screen === "outage") {
      // The website stops answering while the reception works on it.
      showSite();
      await wait(3000);
      saveConfig({ serverUrl: "http://127.0.0.1:9" });
      await wait(20_000);
    } else showLocal(`#/${screen}`);
    await shot(screen);
  }
  app.quit();
}

app.on("window-all-closed", () => {
  // macOS keeps the app (and the hub) running in the dock.
  if (process.platform !== "darwin") app.quit();
});
app.on("activate", showWindow);
app.on("before-quit", () => {
  quitting = true;
  sync.stop();
  void hub.close();
});
