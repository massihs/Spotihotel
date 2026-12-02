/**
 * Only same-origin relative paths: "/x" but never "//evil.com" nor "/\evil.com" (browsers read a
 * backslash as a slash, which would make it protocol-relative), and no control characters.
 */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  if (!value.startsWith("/") || /^\/[\/\\]/.test(value) || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  return value;
}
