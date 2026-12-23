import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/origin";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteOrigin();
  return [
    { url: origin, changeFrequency: "monthly", priority: 1 },
  ];
}
