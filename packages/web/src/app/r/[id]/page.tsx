import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatCompactNumber } from "@minocorp/recap-schema";
import { RecapExperience } from "@/components/recap-experience";
import { getRecapStore } from "@/lib/store";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const recap = await getRecapStore().get(id);
  if (!recap) {
    return { title: "Recap not found" };
  }
  const title = `@${recap.profile.handle} — Recap ${recap.year}`;
  const description = `${formatCompactNumber(recap.tokens.total)} tokens across ${recap.activity.activeDays} active days in ${recap.year}.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: `/api/recaps/${id}/og.png`, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/api/recaps/${id}/og.png`],
    },
  };
}

export default async function SharedRecapPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const recap = await getRecapStore().get(id);
  if (!recap) notFound();

  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  const shareUrl = origin ? `${origin}/r/${id}` : undefined;

  return <RecapExperience recap={recap} shareUrl={shareUrl} />;
}
