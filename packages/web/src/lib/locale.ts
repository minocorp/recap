import type { Locale } from "@minocorp/recap-show";

/** Korean unless the first language the browser asks for is something else. */
export function localeFrom(headers: Headers): Locale {
  const wanted = (headers.get("accept-language") ?? "").trim().toLowerCase();
  return !wanted || wanted.startsWith("ko") || wanted.startsWith("*") ? "ko" : "en";
}

/** Where this site is reached, for commands people copy */
export function originFrom(headers: Headers): string {
  const host = headers.get("x-forwarded-host") || headers.get("host") || "localhost:3000";
  const proto = headers.get("x-forwarded-proto") || (/^(localhost|127\.0\.0\.1)/.test(host) ? "http" : "https");
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || `${proto}://${host}`;
}
