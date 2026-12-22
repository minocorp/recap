import type { Metadata } from "next";
import { JetBrains_Mono, Noto_Sans_KR } from "next/font/google";
import { getSiteOrigin } from "@/lib/origin";
import "./globals.css";

const notoSansKr = Noto_Sans_KR({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

const siteOrigin = getSiteOrigin();

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: {
    default: "Recap — Your Year with AI",
    template: "%s · Recap",
  },
  description:
    "Compile local AI coding agent logs into a clean year-in-review story and Instagram / X share cards without uploading raw code or prompts.",
  openGraph: {
    type: "website",
    siteName: "Recap",
    title: "Recap — Your Year with AI",
    description:
      "Compile local AI coding agent logs into a clean year-in-review story and share cards.",
    url: siteOrigin,
    images: [{ url: "/api/recaps/demo-typical/og.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Recap — Your Year with AI",
    description:
      "Compile local AI coding agent logs into a clean year-in-review story and share cards.",
    images: ["/api/recaps/demo-typical/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className={`${notoSansKr.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#09090B] text-white antialiased">{children}</body>
    </html>
  );
}
