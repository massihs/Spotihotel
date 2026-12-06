import "server-only";
import { createWriteStream } from "node:fs";
import { mkdir, readdir, rename, rm, stat, statfs } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebReadableStream } from "node:stream/web";

/**
 * Mirror of the desktop installers on the site's own disk.
 *
 * The installers are published as GitHub releases (.github/workflows/desktop.yml), which can be
 * slow or blocked from Iran. The site copies the latest release once onto its persistent storage
 * (the Liara disk mounted on .storage) and serves it from spotihotel.ir: same domain as the site,
 * downloads can resume. Until the copy is complete, visitors are sent to GitHub.
 */
export const REPO = "massihs/Spotihotel";
export const INSTALLERS = {
  windows: { file: "Spotihotel-Setup.exe", type: "application/vnd.microsoft.portable-executable" },
  mac: { file: "Spotihotel-mac.dmg", type: "application/x-apple-diskimage" },
} as const;
export type Platform = keyof typeof INSTALLERS;
export const isPlatform = (v: string): v is Platform => v in INSTALLERS;

export const githubUrl = (p: Platform) =>
  `https://github.com/${REPO}/releases/latest/download/${INSTALLERS[p].file}`;

/** The mirror lives on the local disk only (an S3 bucket serves its own files). */
const mirrorRoot = () =>
  process.env.STORAGE_DRIVER === "s3" || process.env.DESKTOP_MIRROR === "off"
    ? null
    : path.resolve(process.env.STORAGE_LOCAL_DIR || "./.storage", "desktop");

let latest: { tag: string; at: number } | null = null;

/** Tag of the latest release (desktop-v1.1.0), read from GitHub's redirect; cached 30 minutes. */
export async function latestTag(): Promise<string | null> {
  if (latest && Date.now() - latest.at < 30 * 60_000) return latest.tag;
  try {
    const res = await fetch(`https://github.com/${REPO}/releases/latest`, {
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    const tag = /\/releases\/tag\/(desktop-v[\w.-]+)$/.exec(res.headers.get("location") ?? "")?.[1];
    if (tag) latest = { tag, at: Date.now() };
    return tag ?? latest?.tag ?? null;
  } catch {
    return latest?.tag ?? null;
  }
}

/** The complete local copy of a platform's installer for this release, if there is one. */
export async function mirrored(p: Platform): Promise<{ path: string; size: number; tag: string } | null> {
  const root = mirrorRoot();
  const tag = root ? await latestTag() : null;
  if (!root || !tag) return null;
  const file = path.join(root, tag, INSTALLERS[p].file);
  try {
    const s = await stat(file);
    return s.isFile() && s.size > 0 ? { path: file, size: s.size, tag } : null;
  } catch {
    return null;
  }
}

const running = new Set<string>();

/**
 * Copies the latest installer of a platform from GitHub when it is not mirrored yet. One copy at a
 * time per file, written to a temporary name then renamed (never a half file served); older
 * releases are removed once the new one is in. Never throws.
 */
export async function ensureMirror(p: Platform): Promise<"ready" | "copying" | "off" | "failed"> {
  const root = mirrorRoot();
  if (!root) return "off";
  if (await mirrored(p)) return "ready";
  const tag = await latestTag();
  if (!tag) return "failed";
  const key = `${tag}/${p}`;
  if (running.has(key)) return "copying";
  running.add(key);
  const dir = path.join(root, tag);
  const target = path.join(dir, INSTALLERS[p].file);
  const tmp = `${target}.part-${process.pid}`;
  try {
    await mkdir(dir, { recursive: true });
    const res = await fetch(`https://github.com/${REPO}/releases/download/${tag}/${INSTALLERS[p].file}`, {
      signal: AbortSignal.timeout(30 * 60_000),
    });
    const size = Number(res.headers.get("content-length") ?? 0);
    if (!res.ok || !res.body) throw new Error(`GitHub ${res.status}`);
    // Keep room on the disk: the uploads (photos, logos) come first.
    const fs = await statfs(dir);
    if (size && fs.bavail * fs.bsize < size * 2 + 500 * 1024 * 1024) throw new Error("not enough disk space");
    await pipeline(Readable.fromWeb(res.body as unknown as WebReadableStream), createWriteStream(tmp));
    if (size && (await stat(tmp)).size !== size) throw new Error("incomplete download");
    await rename(tmp, target);
    for (const old of await readdir(root)) {
      if (old !== tag) await rm(path.join(root, old), { recursive: true, force: true });
    }
    console.log(`[desktop] mirrored ${tag} ${INSTALLERS[p].file}`);
    return "ready";
  } catch (e) {
    await rm(tmp, { force: true }).catch(() => {});
    console.error(`[desktop] mirror ${key} failed:`, e instanceof Error ? e.message : e);
    return "failed";
  } finally {
    running.delete(key);
  }
}

/** Starts both copies in the background (dashboard visits, the periodic cron). */
export function warmMirror() {
  for (const p of Object.keys(INSTALLERS) as Platform[]) void ensureMirror(p);
}
