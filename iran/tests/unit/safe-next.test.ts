import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext", () => {
  it("keeps same-origin paths", () => {
    expect(safeNext("/dashboard/abc?x=1")).toBe("/dashboard/abc?x=1");
    expect(safeNext("/")).toBe("/");
  });

  it("refuses anything that can leave the site", () => {
    for (const v of [
      "//evil.com",
      "/\\evil.com",
      "/\\/evil.com",
      "https://evil.com",
      "evil.com",
      "/\tevil",
      "/a\nb",
      null,
      3,
    ]) {
      expect(safeNext(v)).toBeNull();
    }
  });
});
