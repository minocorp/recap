import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Recap — Your Year with AI",
  description:
    "Compile local AI coding agent usage into a clean interactive year-in-review and Instagram-ready share cards.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-[#09090B] text-white antialiased">{children}</body>
    </html>
  );
}
