/**
 * Site configuration: the one place for site-wide facts.
 * Everything marked TO CONFIRM must come from the owner — never invent it.
 */
export interface NavItem {
  href: string;
  label: string;
}

export const site = {
  /** TO CONFIRM per project. The starter uses a neutral demo name. */
  name: "3D Starter Kit",
  description: "Demo of the Universal 3D Website starter kit: a persistent WebGL scene with HTML content layered above it.",
  /** Canonical origin. Set NEXT_PUBLIC_SITE_URL in each environment. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  locale: "en_GB",
  lang: "en",
  /** Search engines may index only when explicitly enabled for production. */
  indexable: process.env.NEXT_PUBLIC_SITE_INDEXABLE === "true",
  /** Default social image (relative to /public). */
  ogImage: { src: "/og.png", width: 1200, height: 630, alt: "The starter kit demo page with its 3D demo object" },
  nav: [
    { href: "/#materials", label: "Materials" },
    { href: "/#construction", label: "Construction" },
    { href: "/#blueprint", label: "Blueprint" },
    { href: "/#contact", label: "Contact" },
  ] satisfies NavItem[],
  /** Routes listed in sitemap.xml. */
  routes: ["/"],
} as const;

export function absoluteUrl(path = "/"): string {
  return new URL(path, site.url + "/").toString();
}
