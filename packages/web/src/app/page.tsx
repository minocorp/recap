import { headers } from "next/headers";
import { LandingClient } from "@/components/landing-client";

export default async function HomePage() {
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "localhost:3000";
  const proto = hdrs.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || `${proto}://${host}`;
  const acceptLang = hdrs.get("accept-language") || "";
  const initialLocale = acceptLang.toLowerCase().startsWith("en") ? "en" : "ko";
  const year = new Date().getFullYear();

  return <LandingClient origin={origin} initialLocale={initialLocale} year={year} />;
}
