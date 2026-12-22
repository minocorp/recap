import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/origin";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteOrigin();
  return [
    { url: origin, changeFrequency: "monthly", priority: 1 },
    { url: `${origin}/demo/typical`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${origin}/demo/sparse`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${origin}/demo/heavy`, changeFrequency: "monthly", priority: 0.5 },
  ];
}
