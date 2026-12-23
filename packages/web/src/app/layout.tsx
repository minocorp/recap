import type { Metadata } from "next";
import { getSiteOrigin } from "@/lib/origin";
import "./globals.css";

const siteOrigin = getSiteOrigin();

const title = "Recap: 올해 AI 결산";
const description = "몇 마디나 했는지, 토큰은 얼마나 썼는지, 뭘 하느라 그랬는지. 내 기록은 내 컴퓨터에서만 열려요.";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: { default: title, template: "%s · Recap" },
  description,
  openGraph: { type: "website", siteName: "Recap", title, description },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased">{children}</body>
    </html>
  );
}
