import type { MetadataRoute } from "next";
import { absoluteUrl, site } from "@/config/site";

/** Blocks all crawlers unless NEXT_PUBLIC_SITE_INDEXABLE=true (so previews never get indexed). */
export default function robots(): MetadataRoute.Robots {
  if (!site.indexable) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/" }, sitemap: absoluteUrl("/sitemap.xml"), host: site.url };
}
