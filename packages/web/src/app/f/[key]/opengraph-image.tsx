import { readPreviewKey } from "@minocorp/recap-show";
import { OG_SIZE, heapImage } from "@/lib/og-heap";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "AI 결산";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ key: string }> }) {
  const seen = readPreviewKey((await params).key);
  if (!seen) return new Response("Not found", { status: 404 });
  const said = `${seen.total.toLocaleString("ko-KR")}마디`;
  return heapImage({ lead: `${seen.year} AI 결산${seen.tokens ? `, ${said}` : ""}`, title: seen.tokens ? `${seen.tokens} 토큰` : said, words: false });
}
