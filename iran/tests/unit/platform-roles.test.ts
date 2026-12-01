import { describe, expect, it } from "vitest";
import { canPlatform, platformAccess, platformCaps } from "@/lib/platform-roles";

describe("platform roles", () => {
  it("gives a super admin every right", () => {
    const u = { isSuperAdmin: true, platformRole: null };
    expect(platformAccess(u)).toBe("super");
    expect(canPlatform(u, "team")).toBe(true);
    expect(canPlatform(u, "plans")).toBe(true);
  });

  it("limits support to the support console and read-only lists", () => {
    const u = { isSuperAdmin: false, platformRole: "support" };
    expect([...platformCaps(u)].sort()).toEqual(["errors", "overview", "restaurants", "support", "users"]);
    expect(canPlatform(u, "restaurants.status")).toBe(false);
    expect(canPlatform(u, "plans")).toBe(false);
    expect(canPlatform(u, "team")).toBe(false);
  });

  it("limits sales to hotels, plans, music and audience", () => {
    const u = { isSuperAdmin: false, platformRole: "sales" };
    expect(canPlatform(u, "plans")).toBe(true);
    expect(canPlatform(u, "restaurants.status")).toBe(true);
    expect(canPlatform(u, "support")).toBe(false);
    expect(canPlatform(u, "team")).toBe(false);
  });

  it("gives nothing to ordinary accounts or unknown roles", () => {
    expect(canPlatform({ isSuperAdmin: false, platformRole: null })).toBe(false);
    expect(canPlatform({ isSuperAdmin: false, platformRole: "owner" })).toBe(false);
    expect(canPlatform(null)).toBe(false);
  });
});
