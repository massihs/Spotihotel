import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { contextMenuItems, freeFileName, isNewer, nextZoom, restoreBounds, shortcutFor } from "../src/desktop.js";
import { translator } from "../offline/i18n.js";

test("update: only a higher x.y.z is newer", () => {
  assert.equal(isNewer("1.2.0", "1.1.0"), true);
  assert.equal(isNewer("1.10.0", "1.9.9"), true);
  assert.equal(isNewer("v2.0.0", "1.9.9"), true);
  assert.equal(isNewer("1.1.0", "1.1.0"), false);
  assert.equal(isNewer("1.0.9", "1.1.0"), false);
  assert.equal(isNewer(null, "1.1.0"), false);
  assert.equal(isNewer("1.2", "1.1.0"), false);
  assert.equal(isNewer("1.2.0-beta", "1.1.0"), false);
});

test("zoom: steps through the sizes and stops at both ends", () => {
  assert.equal(nextZoom(1, 1), 1.1);
  assert.equal(nextZoom(1.1, 1), 1.25);
  assert.equal(nextZoom(1.5, 1), 1.5);
  assert.equal(nextZoom(0.8, -1), 0.8);
  assert.equal(nextZoom(1.25, 0), 1);
  // A size outside the list goes to the nearest one in that direction.
  assert.equal(nextZoom(1.05, 1), 1.1);
  assert.equal(nextZoom(1.05, -1), 1);
  assert.equal(nextZoom(undefined, 1), 1.1);
});

test("shortcuts: reload, history, zoom, print, full screen", () => {
  const k = (key, mods = {}) => shortcutFor({ type: "keyDown", key, ...mods });
  assert.equal(k("F5"), "reload");
  assert.equal(k("F5", { control: true }), "hardReload");
  assert.equal(k("r", { control: true }), "reload");
  assert.equal(k("R", { control: true, shift: true }), "hardReload");
  assert.equal(k("ArrowLeft", { alt: true }), "back");
  assert.equal(k("ArrowRight", { alt: true }), "forward");
  assert.equal(k("=", { control: true }), "zoomIn");
  assert.equal(k("+", { control: true, shift: true }), "zoomIn");
  assert.equal(k("-", { control: true }), "zoomOut");
  assert.equal(k("0", { control: true }), "zoomReset");
  assert.equal(k("p", { control: true }), "print");
  assert.equal(k("F11"), "fullscreen");
  // Typing is left alone, and so are the website's own shortcuts (Ctrl+K search).
  assert.equal(k("r"), null);
  assert.equal(k("ArrowLeft"), null);
  assert.equal(k("k", { control: true }), null);
  assert.equal(shortcutFor({ type: "keyUp", key: "F5" }), null);
});

test("right-click menu: editing, links, spelling, then navigation", () => {
  const ids = (items) => items.map((i) => (i === "-" ? "-" : i.id));
  const field = contextMenuItems({ isEditable: true, editFlags: { canCut: true, canCopy: true, canPaste: true } }, { canBack: true });
  assert.deepEqual(ids(field), ["cut", "copy", "paste", "selectAll", "-", "back", "forward", "reload", "-", "print"]);
  assert.equal(field.find((i) => i.id === "forward").enabled, false);
  assert.equal(field.find((i) => i.id === "back").enabled, true);

  const text = contextMenuItems({ selectionText: " Ali " });
  assert.equal(ids(text)[0], "copy");
  assert.equal(ids(contextMenuItems({ selectionText: "  " }))[0], "back");

  const link = contextMenuItems({ linkURL: "https://spotihotel.ir/h/x" });
  assert.deepEqual(ids(link).slice(0, 3), ["openLink", "copyLink", "-"]);
  // Only web links are offered to the browser.
  assert.equal(ids(contextMenuItems({ linkURL: "javascript:alert(1)" }))[0], "back");

  const spell = contextMenuItems({ isEditable: true, misspelledWord: "recepion", dictionarySuggestions: ["reception"] });
  assert.deepEqual(spell[0], { id: "replace", text: "reception" });
  assert.equal(spell[1].id, "addWord");

  // Every label exists in the four languages.
  const all = [field, link, spell, contextMenuItems({ mediaType: "image", srcURL: "https://x/y.png" })].flat();
  for (const locale of ["fa", "fr", "en", "ar"]) {
    const t = translator(locale);
    for (const i of all) if (i !== "-" && i.label) assert.notEqual(t(i.label), i.label, `${locale}:${i.label}`);
  }
});

test("window place: kept on a screen that is still there", () => {
  const screen = [{ x: 0, y: 0, width: 1920, height: 1040 }];
  assert.deepEqual(restoreBounds({ x: 100, y: 50, width: 1200, height: 800 }, screen), { x: 100, y: 50, width: 1200, height: 800 });
  // The second monitor was unplugged.
  assert.equal(restoreBounds({ x: 2100, y: 50, width: 1200, height: 800 }, screen), null);
  // Title bar above the screen: the window could not be moved.
  assert.equal(restoreBounds({ x: 100, y: -300, width: 1200, height: 800 }, screen), null);
  assert.equal(restoreBounds({ x: 100, y: 50, width: 100, height: 80 }, screen), null);
  assert.equal(restoreBounds(null, screen), null);
  assert.equal(restoreBounds({ x: "a", y: 0, width: 900, height: 700 }, screen), null);
  const two = [...screen, { x: 1920, y: 0, width: 1280, height: 1000 }];
  assert.ok(restoreBounds({ x: 2100, y: 50, width: 1000, height: 800 }, two));
});

test("downloads: never overwrite a file, never escape the folder", () => {
  const dir = path.join("/home", "r", "Downloads");
  const taken = new Set([path.join(dir, "facture.pdf"), path.join(dir, "facture (1).pdf")]);
  const exists = (f) => taken.has(f);
  assert.equal(freeFileName(dir, "facture.pdf", exists), path.join(dir, "facture (2).pdf"));
  assert.equal(freeFileName(dir, "rapport.xlsx", exists), path.join(dir, "rapport.xlsx"));
  assert.equal(path.dirname(freeFileName(dir, "../../etc/passwd", exists)), dir);
  assert.equal(freeFileName(dir, "", exists), path.join(dir, "download"));
});
