/**
 * Where to send someone after sign-in (`?next=`). Only a path on this site: anything that a browser
 * could read as another origin ("//evil.com", "/\evil.com", "/%09/evil.com", "https://…") falls back
 * to the home page. Pure, so it's unit-tested.
 */
export function safeNextPath(raw: unknown): string {
  const next = Array.isArray(raw) ? raw[0] : raw;
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  // Backslashes and control characters (tab, newline…) are normalized by browsers into "//".
  if (/[\\\u0000-\u001f\u007f]/.test(next) || /%(?:5c|0[0-9a-f]|1[0-9a-f]|7f)/i.test(next)) return "/";
  try {
    const base = "http://same.invalid";
    const u = new URL(next, base);
    if (u.origin !== base) return "/";
    return u.pathname + u.search + u.hash;
  } catch {
    return "/";
  }
}
