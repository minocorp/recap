import { headers } from "next/headers";
import { DemoShow } from "@/components/show-view";
import { localeFrom, originFrom } from "@/lib/locale";

const TEXT = {
  ko: { lead: "올해 AI에게 한 말, 한눈에.", about: "몇 마디나 했는지, 토큰은 얼마나 썼는지, 뭘 하느라 그랬는지 내 기록으로 보여드려요. 기록은 내 컴퓨터에서만 열려요." },
  en: { lead: "Your year with AI, at a glance.", about: "See how much you said, how many tokens it took and what it was all for, from your own logs. They only ever open on your computer." },
};

export default async function HomePage() {
  const h = await headers();
  const locale = localeFrom(h);
  return <DemoShow locale={locale} origin={originFrom(h)} {...TEXT[locale]} />;
}
