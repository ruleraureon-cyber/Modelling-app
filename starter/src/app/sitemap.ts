import type { MetadataRoute } from "next";
import { absoluteUrl, site } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return site.routes.map((path) => ({ url: absoluteUrl(path), changeFrequency: "monthly", priority: path === "/" ? 1 : 0.7 }));
}
