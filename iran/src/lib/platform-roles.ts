/**
 * Spotihotel team (platform) access. A super admin can do everything, including entering any
 * hotel's dashboard and managing the team. The limited roles only reach their part of /admin and
 * never a hotel's own dashboard: guest records and hotel accounts stay out of their reach.
 */
export const PLATFORM_ROLES = ["support", "sales"] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];
/** What the team page offers: the limited roles, plus full access. */
export const PLATFORM_ACCESS = ["super", ...PLATFORM_ROLES] as const;
export type PlatformAccess = (typeof PLATFORM_ACCESS)[number];

export const PLATFORM_CAPS = [
  "overview",
  "restaurants",
  "restaurants.status",
  "users",
  "plans",
  "music",
  "audience",
  "errors",
  "support",
  "team",
] as const;
export type PlatformCap = (typeof PLATFORM_CAPS)[number];

const ROLE_CAPS: Record<PlatformRole, readonly PlatformCap[]> = {
  support: ["overview", "restaurants", "users", "errors", "support"],
  sales: ["overview", "restaurants", "restaurants.status", "users", "plans", "music", "audience"],
};

export type PlatformUser = { isSuperAdmin: boolean; platformRole?: string | null };

export function platformAccess(user: PlatformUser | null | undefined): PlatformAccess | null {
  if (!user) return null;
  if (user.isSuperAdmin) return "super";
  return (PLATFORM_ROLES as readonly string[]).includes(user.platformRole ?? "")
    ? (user.platformRole as PlatformRole)
    : null;
}

export function platformCaps(user: PlatformUser | null | undefined): ReadonlySet<PlatformCap> {
  const access = platformAccess(user);
  if (!access) return new Set();
  return new Set(access === "super" ? PLATFORM_CAPS : ROLE_CAPS[access]);
}

export function canPlatform(user: PlatformUser | null | undefined, cap?: PlatformCap): boolean {
  const caps = platformCaps(user);
  return cap ? caps.has(cap) : caps.size > 0;
}
