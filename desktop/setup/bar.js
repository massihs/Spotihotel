import { isRtl, translator } from "/i18n.js";

const $ = (id) => document.getElementById(id);
const api = window.spotihotel;
let t = translator("fa");
let toastUntil = 0;
let loading = false;

/** Shortcut hints in the tooltips, as each system writes them. */
const keys = (mac) => ({
  back: mac ? "⌘[" : "Alt+←",
  forward: mac ? "⌘]" : "Alt+→",
  reload: mac ? "⌘R" : "F5",
  zoom: mac ? "⌘0" : "Ctrl+0",
});

function button(label, onclick, gold = false) {
  const b = document.createElement("button");
  b.className = `act${gold ? " gold" : ""}`;
  b.textContent = label;
  b.onclick = onclick;
  return b;
}

function render(s) {
  if (!s) return;
  t = translator(s.locale);
  const lang = s.locale === "fa" ? "fa-IR" : s.locale;
  const num = (n) => new Intl.NumberFormat(lang).format(n);
  document.documentElement.dir = isRtl(s.locale) ? "rtl" : "ltr";
  document.documentElement.lang = s.locale;
  const k = keys(s.platform === "darwin");
  $("name").textContent = s.restaurantName ?? "Spotihotel";
  const online = s.status.online;

  // History and loading of the page below.
  $("back").disabled = !s.nav?.canBack;
  $("forward").disabled = !s.nav?.canForward;
  $("back").title = `${t("navBack")} (${k.back})`;
  $("forward").title = `${t("navForward")} (${k.forward})`;
  $("reload").title = `${t("navReload")} (${k.reload})`;
  $("reload").classList.toggle("spin", !!s.nav?.loading);
  if (!!s.nav?.loading !== loading) {
    loading = !!s.nav?.loading;
    const bar = $("progress");
    bar.className = "progress";
    void bar.offsetWidth;
    bar.className = `progress ${loading ? "run" : "done"}`;
  }

  // Before the PC is linked there is no connection to report.
  $("pill").className = `pill ${online ? "on" : "off"}${s.linked ? "" : " hidden"}`;
  $("pillText").textContent = online ? t("online") : t("offline");

  const msg = $("msg");
  const text = $("msgText");
  for (const el of [...msg.querySelectorAll(".act")]) el.remove();
  const backOnline = s.linked && online && s.mode === "local";
  const fresh = (at, ms) => at && Date.now() - at < ms;
  if (fresh(s.download?.at, 15000)) {
    msg.className = "msg toast";
    text.textContent = t("downloaded", { name: s.download.name });
    msg.append(
      button(t("openFile"), () => api.action("openDownload"), true),
      button(t("showInFolder"), () => api.action("showDownload")),
    );
    toastUntil = s.download.at + 15000;
  } else if (s.toast && fresh(s.toast.at, 8000)) {
    msg.className = "msg toast";
    text.textContent = t(`toast${s.toast.key[0].toUpperCase()}${s.toast.key.slice(1)}`, s.toast.values);
    if (s.toast.key === "online" && backOnline) msg.append(button(t("backToSite"), () => api.action("site"), true));
    toastUntil = s.toast.at + 8000;
  } else if (Date.now() > toastUntil) {
    msg.className = "msg";
    text.textContent = s.status.syncing
      ? t("syncing")
      : !online && s.linked
        ? t("offlineLong")
        : s.status.pending
          ? t("pending", { n: num(s.status.pending) })
          : "";
  }

  // Phones join the hub with this code (useful mostly offline).
  $("phones").innerHTML =
    s.linked && (s.mode === "local" || !online) && s.addresses[0]
      ? `${t("phones")}: <span dir="ltr">${s.addresses[0]}</span> · ${t("code")} <b class="code">${s.pairCode}</b>`
      : "";

  // A newer version: one click downloads it from the website and opens the installer.
  const up = s.update;
  const upBtn = $("update");
  upBtn.classList.toggle("hidden", !up);
  if (up) {
    upBtn.className = `up${up.state === "downloading" ? " busy" : up.state === "failed" ? " failed" : ""}`;
    upBtn.style.setProperty("--p", `${up.progress ?? 0}%`);
    upBtn.disabled = up.state === "downloading" || up.state === "opened";
    $("updateText").textContent =
      up.state === "downloading"
        ? t("updateDownloading", { p: num(up.progress ?? 0) })
        : up.state === "failed"
          ? t("updateFailed")
          : up.state === "opened"
            ? t("updateOpened")
            : `${t("updateAvailable", { v: up.version })} · ${t("updateInstall")}`;
  }

  const zoom = $("zoom");
  zoom.classList.toggle("hidden", Math.abs((s.zoom ?? 1) - 1) < 0.001);
  zoom.textContent = `${num(Math.round((s.zoom ?? 1) * 100))}${isRtl(s.locale) ? "٪" : "%"}`;
  zoom.title = `${t("zoomReset")} (${k.zoom})`;

  $("site").textContent = t("site");
  $("site").setAttribute("aria-pressed", String(s.mode === "site" || s.mode === "setup"));
  // Back online while on the offline screens: the way back to the website glows.
  $("site").classList.toggle("pulse", backOnline);
  $("local").textContent = s.hotel ? t("localHotel") : t("local");
  $("local").setAttribute("aria-pressed", String(s.mode === "local"));
  $("local").classList.toggle("hidden", !s.linked);
  $("sync").textContent = t("syncNow");
  $("sync").classList.toggle("hidden", !s.linked || !s.status.pending);
  $("settings").setAttribute("aria-pressed", String(s.mode === "settings"));
  $("settings").title = t("settings");
}

$("back").onclick = () => api.action("nav", "back");
$("forward").onclick = () => api.action("nav", "forward");
$("reload").onclick = () => api.action("nav", "reload");
$("zoom").onclick = () => api.action("nav", "zoomReset");
$("update").onclick = () => api.action("installUpdate");
$("site").onclick = () => api.action("site");
$("local").onclick = () => api.action("local");
$("sync").onclick = () => api.action("sync").then(render);
$("settings").onclick = () => api.action("settings");
api.onState(render);
api.state().then(render);
setInterval(() => api.state().then(render), 4000);
