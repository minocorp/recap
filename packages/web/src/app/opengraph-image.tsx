import { OG_SIZE, heapImage } from "@/lib/og-heap";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "올해 AI에게 한 말이 쓴 토큰만큼 커져서 화면을 채운 모습";
export const dynamic = "force-dynamic";

export default function Image() {
  return heapImage({ lead: "올해 AI에게 한 말", title: "ㅇㅇ 한마디에 214M 토큰", words: true });
}
