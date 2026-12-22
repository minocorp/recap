import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEMO_PROFILES, formatCompactNumber } from "@minocorp/recap-schema";
import { RecapExperience } from "@/components/recap-experience";
import { getSiteOrigin } from "@/lib/origin";

type DemoProfileKey = keyof typeof DEMO_PROFILES;

function isDemoKey(value: string): value is DemoProfileKey {
  return value === "sparse" || value === "typical" || value === "heavy";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ profile: string }>;
}): Promise<Metadata> {
  const { profile } = await params;
  if (!isDemoKey(profile)) return { title: "Recap Demo" };
  const recap = DEMO_PROFILES[profile];
  const title = `@${recap.profile.handle} — Recap ${recap.year} Demo`;
  const description = `${formatCompactNumber(recap.tokens.total)} tokens across ${recap.activity.activeDays} active days.`;
  const ogPath = `/api/recaps/demo-${profile}/og.png`;
  return {
    title,
    description,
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

export default async function DemoRecapPage({
  params,
}: {
  params: Promise<{ profile: string }>;
}) {
  const { profile } = await params;
  if (!isDemoKey(profile)) notFound();

  return (
    <RecapExperience
      recap={DEMO_PROFILES[profile]}
      shareUrl={`${getSiteOrigin()}/demo/${profile}`}
      isDemo
    />
  );
}
