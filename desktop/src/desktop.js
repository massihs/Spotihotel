import path from "node:path";

/**
 * The parts of the desktop shell that do not need Electron: version comparison for updates,
 * keyboard shortcuts, the right-click menu, the window's place on screen and download file
 * names. Kept apart so that they can be tested without starting the app.
 */

/** "1.10.0" > "1.9.2"; anything that is not x.y.z is never newer. */
export function isNewer(latest, current) {
  const parse = (v) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(v ?? "").trim())?.slice(1).map(Number);
  const a = parse(latest);
  const b = parse(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

/** Text sizes offered (the zoom of the website and of the local screens). */
export const ZOOMS = [0.8, 0.9, 1, 1.1, 1.25, 1.5];
export function nextZoom(current, step) {
  const z = Number(current) || 1;
  if (step === 0) return 1;
  const i = ZOOMS.findIndex((v) => Math.abs(v - z) < 0.001);
  if (i === -1) return step > 0 ? (ZOOMS.find((v) => v > z) ?? ZOOMS.at(-1)) : (ZOOMS.findLast((v) => v < z) ?? ZOOMS[0]);
  return ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, i + step))];
}

/**
 * Keyboard shortcuts of the window (Windows and Linux; macOS has them in its menu bar).
 * `input` is Electron's before-input-event input. Returns an action name or null.
 */
export function shortcutFor(input) {
  if (input.type !== "keyDown") return null;
  const key = String(input.key ?? "");
  const ctrl = input.control || input.meta;
  if (key === "F5") return ctrl ? "hardReload" : "reload";
  if (key === "F11") return "fullscreen";
  if (input.alt && !ctrl && key === "ArrowLeft") return "back";
  if (input.alt && !ctrl && key === "ArrowRight") return "forward";
  if (key === "BrowserBack") return "back";
  if (key === "BrowserForward") return "forward";
  if (!ctrl || input.alt) return null;
  const k = key.toLowerCase();
  if (k === "r") return input.shift ? "hardReload" : "reload";
  if (k === "p" && !input.shift) return "print";
  if (k === "=" || k === "+" || input.code === "NumpadAdd") return "zoomIn";
  if (k === "-" || k === "_" || input.code === "NumpadSubtract") return "zoomOut";
  if (k === "0" || input.code === "Numpad0") return "zoomReset";
  return null;
}

/**
 * The right-click menu, as a list of items: { id, label } (label is a translation key),
 * { id, text } for a spelling suggestion, or "-" for a separator. `p` is Electron's
 * context-menu params; `nav` says whether the page can go back or forward.
 */
export function contextMenuItems(p, nav = {}) {
  const groups = [];
  if (p.misspelledWord) {
    const g = (p.dictionarySuggestions ?? []).slice(0, 5).map((s) => ({ id: "replace", text: s }));
    g.push({ id: "addWord", label: "ctxAddWord" });
    groups.push(g);
  }
  if (p.linkURL && /^https?:\/\//.test(p.linkURL)) {
    groups.push([
      { id: "openLink", label: "ctxOpenLink" },
      { id: "copyLink", label: "ctxCopyLink" },
    ]);
  }
  if (p.mediaType === "image" && p.srcURL) {
    groups.push([
      { id: "copyImage", label: "ctxCopyImage" },
      { id: "saveImage", label: "ctxSaveImage" },
    ]);
  }
  const f = p.editFlags ?? {};
  if (p.isEditable) {
    groups.push([
      { id: "cut", label: "ctxCut", enabled: !!f.canCut },
      { id: "copy", label: "ctxCopy", enabled: !!f.canCopy },
      { id: "paste", label: "ctxPaste", enabled: !!f.canPaste },
      { id: "selectAll", label: "ctxSelectAll" },
    ]);
  } else if (String(p.selectionText ?? "").trim()) {
    groups.push([{ id: "copy", label: "ctxCopy" }]);
  }
  groups.push([
    { id: "back", label: "navBack", enabled: !!nav.canBack },
    { id: "forward", label: "navForward", enabled: !!nav.canForward },
    { id: "reload", label: "navReload" },
  ]);
  groups.push([{ id: "print", label: "ctxPrint" }]);
  return groups.flatMap((g, i) => (i ? ["-", ...g] : g));
}

/**
 * Where to reopen the window: the saved place if it is still on a screen (a second monitor
 * may have been unplugged), else null (centred, maximized on first launch).
 * `displays` are the screens' work areas: [{ x, y, width, height }].
 */
export function restoreBounds(saved, displays) {
  if (!saved) return null;
  const { x, y, width, height } = saved;
  if (![x, y, width, height].every(Number.isFinite) || width < 380 || height < 300) return null;
  const visible = displays.some((d) => {
    const w = Math.min(x + width, d.x + d.width) - Math.max(x, d.x);
    const h = Math.min(y + height, d.y + d.height) - Math.max(y, d.y);
    // Enough of the window, title included, to grab it.
    return w >= 160 && h >= 80 && y >= d.y - 8 && y < d.y + d.height - 40;
  });
  return visible ? { x, y, width, height } : null;
}

/** A file name for a download that does not overwrite one already there: "facture (2).pdf". */
export function freeFileName(dir, name, exists) {
  const clean = String(name || "download").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").slice(0, 150) || "download";
  const ext = path.extname(clean);
  const base = clean.slice(0, clean.length - ext.length);
  let candidate = clean;
  for (let i = 1; exists(path.join(dir, candidate)) && i < 1000; i++) candidate = `${base} (${i})${ext}`;
  return path.join(dir, candidate);
}
