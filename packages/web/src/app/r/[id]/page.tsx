import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatCompactNumber, redactHiddenFields } from "@minocorp/recap-schema";
import { RecapExperience } from "@/components/recap-experience";
import { getSiteOrigin } from "@/lib/origin";
import { getRecapStore } from "@/lib/store";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const record = await getRecapStore().getRecord(id);
  if (!record) {
    return {
      title: "Recap not found",
      robots: { index: false, follow: false },
    };
  }
  const recap = record.data;
  const title = `@${recap.profile.handle} — Recap ${recap.year}`;
  const description = `${formatCompactNumber(recap.tokens.total)} tokens across ${recap.activity.activeDays} active days in ${recap.year}.`;
  const ogPath = `/api/recaps/${id}/og.png?v=${record.contentVersion}`;

  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      images: [{ url: ogPath, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogPath],
    },
  };
}

export default async function SharedRecapPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const record = await getRecapStore().getRecord(id);
  if (!record) notFound();

  const shareUrl = `${getSiteOrigin()}/r/${id}`;

  return <RecapExperience recap={redactHiddenFields(record.data)} recapId={id} shareUrl={shareUrl} />;
}
