import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Member and admin areas, auth flows and QR verification pages are private.
      disallow: ["/admin", "/dashboard", "/auth/", "/reset-password", "/verify/"],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
