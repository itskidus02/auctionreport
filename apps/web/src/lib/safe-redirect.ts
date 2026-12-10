export const DEFAULT_AUTH_REDIRECT = "/dashboard";

/**
 * Only allow same-origin, absolute-path redirects. Reject protocol-relative
 * URLs, absolute URLs, backslashes, and control characters to prevent open
 * redirects.
 */
export function safeRedirectPath(
  input: string | null | undefined,
  fallback = DEFAULT_AUTH_REDIRECT,
): string {
  if (!input) return fallback;

  const value = input.trim();

  if (value.length === 0 || value.length > 2048) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return fallback;

  try {
    const base = "https://internal.invalid";
    const url = new URL(value, base);

    if (url.origin !== base) return fallback;

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
