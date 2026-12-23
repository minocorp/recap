import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { readPreviewKey } from "@minocorp/recap-show";
import { FriendShow } from "@/components/show-view";
import { localeFrom, originFrom } from "@/lib/locale";

type Props = { params: Promise<{ key: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const seen = readPreviewKey((await params).key);
  if (!seen) return { title: "Recap", robots: { index: false, follow: false } };
  const title = `${seen.year} AI 결산`;
  const description = `AI에게 ${seen.total.toLocaleString("ko-KR")}마디${seen.tokens ? `, ${seen.tokens} 토큰` : ""}`;
  return { title, description, robots: { index: false, follow: false }, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

/** The rest is after the "#", which browsers never send. This server only ever sees the totals in the path. */
export default async function FriendPage({ params }: Props) {
  if (!readPreviewKey((await params).key)) notFound();
  const h = await headers();
  return <FriendShow locale={localeFrom(h)} origin={originFrom(h)} />;
}
