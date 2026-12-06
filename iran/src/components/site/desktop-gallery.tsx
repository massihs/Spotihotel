/**
 * Real screens of the Spotihotel desktop app (Windows and macOS), captured from the app itself:
 * the website in its window, and the offline front desk and till it keeps on the PC.
 */
export const DESKTOP_SHOTS = [
  { file: "win-online", key: "online" },
  { file: "mac-rooms", key: "rooms" },
  { file: "win-offline", key: "offline" },
  { file: "mac-till", key: "till" },
  { file: "win-police", key: "police" },
  { file: "mac-planning", key: "planning" },
] as const;
export type DesktopShotKey = (typeof DESKTOP_SHOTS)[number]["key"];

export function DesktopGallery({
  caption,
  first = 6,
}: {
  caption: (key: DesktopShotKey) => { title: string; os: string };
  /** How many screens to show. */
  first?: number;
}) {
  return (
    <ul className="grid gap-x-6 gap-y-8 md:grid-cols-2">
      {DESKTOP_SHOTS.slice(0, first).map(({ file, key }, i) => {
        const c = caption(key);
        return (
          <li key={file} className={i === 0 ? "md:col-span-2" : undefined}>
            { }
            <img
              src={`/desktop/${file}-960.webp`}
              srcSet={`/desktop/${file}-960.webp 960w, /desktop/${file}-1600.webp 1600w`}
              sizes={i === 0 ? "(min-width: 1024px) 1100px, 100vw" : "(min-width: 768px) 50vw, 100vw"}
              alt={`${c.title} · ${c.os}`}
              loading="lazy"
              decoding="async"
              width={1600}
              height={1080}
              className="w-full"
            />
            <p className="-mt-2 text-center text-sm">
              <span className="font-semibold">{c.title}</span>
              <span className="text-fg-muted"> · {c.os}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
