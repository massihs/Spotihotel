import "server-only";

/**
 * Where the site's download buttons point: /api/v1/download/{windows|mac}, which serves the copy kept on
 * the site's own disk (reachable from Iran) and falls back to the GitHub release
 * (.github/workflows/desktop.yml). DESKTOP_WINDOWS_URL / DESKTOP_MAC_URL set to an https URL send
 * the route to another mirror; "off" hides the button.
 */
export function desktopDownloads() {
  const url = (v: string | undefined, platform: "windows" | "mac") =>
    v === "off" ? null : `/api/v1/download/${platform}`;
  return {
    windows: url(process.env.DESKTOP_WINDOWS_URL, "windows"),
    mac: url(process.env.DESKTOP_MAC_URL, "mac"),
  };
}
