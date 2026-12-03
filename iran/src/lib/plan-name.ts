/** Plan names are stored in English (admin); public pages show them in the reader's language when known. */
export const PLAN_CODES = ["free", "starter", "professional", "enterprise"] as const;

export function planLabel(
  t: { has: (key: string) => boolean; (key: string): string },
  code: string | null | undefined,
  name: string,
) {
  const key = `planNames.${code ?? ""}`;
  return code && t.has(key) ? t(key) : name;
}
