/** Central site identity used by metadata, robots, sitemap and the manifest. */
export const siteConfig = {
  name: "SCI4O Connect",
  organisation: "KUHeS Science for All",
  description:
    "The official member portal for KUHeS Science for All. Register, manage your membership, payments, profile and digital membership card.",
  /** Public origin without a trailing slash. Set NEXT_PUBLIC_SITE_URL in production. */
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
    /\/+$/,
    "",
  ),
  themeColor: "#10265C",
} as const;
