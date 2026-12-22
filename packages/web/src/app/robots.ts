import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/origin";

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/demo/"],
        disallow: ["/r/", "/api/"],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
