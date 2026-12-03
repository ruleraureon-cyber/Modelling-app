import type { Metadata } from "next";
import { absoluteUrl, site } from "@/config/site";

export interface PageSeo {
  title: string;
  description: string;
  /** Path of the page, e.g. "/rooms/deluxe". Used for the canonical URL. */
  path: string;
  image?: { src: string; width: number; height: number; alt: string };
  /** Set false for thank-you pages, drafts, etc. */
  index?: boolean;
  type?: "website" | "article";
}

/**
 * Unique title, description, canonical URL, Open Graph and Twitter card for a
 * page. Use in `export const metadata = buildMetadata({...})` or generateMetadata.
 */
export function buildMetadata(p: PageSeo): Metadata {
  const image = p.image ?? site.ogImage;
  const url = absoluteUrl(p.path);
  const index = site.indexable && p.index !== false;
  return {
    title: p.title,
    description: p.description,
    alternates: { canonical: url },
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: p.type ?? "website",
      url,
      title: p.title,
      description: p.description,
      siteName: site.name,
      locale: site.locale,
      images: [{ url: absoluteUrl(image.src), width: image.width, height: image.height, alt: image.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: p.title,
      description: p.description,
      images: [absoluteUrl(image.src)],
    },
  };
}
