/**
 * JSON-LD (schema.org) builders. Pass only facts the owner has confirmed:
 * optional fields left undefined are dropped from the output, never invented.
 */
type Json = string | number | boolean | null | Json[] | { [k: string]: Json | undefined };
export type JsonLdObject = { "@context": "https://schema.org"; "@type": string } & Record<string, Json | undefined>;

export interface PostalAddress {
  streetAddress?: string;
  addressLocality?: string;
  addressRegion?: string;
  postalCode?: string;
  addressCountry?: string;
}

/** Remove undefined / empty values recursively so incomplete data is omitted. */
export function compact<T extends Json | undefined>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => compact(v)).filter((v) => v !== undefined) as T;
  if (value && typeof value === "object") {
    const out: Record<string, Json> = {};
    for (const [k, v] of Object.entries(value)) {
      const c = compact(v);
      if (c === undefined || c === "" || (Array.isArray(c) && c.length === 0)) continue;
      if (c && typeof c === "object" && !Array.isArray(c) && Object.keys(c).filter((key) => key !== "@type").length === 0) continue;
      out[k] = c;
    }
    return out as T;
  }
  return value;
}

export function organizationJsonLd(o: { name: string; url: string; logo?: string; sameAs?: string[]; email?: string; telephone?: string }): JsonLdObject {
  return compact({ "@context": "https://schema.org", "@type": "Organization", ...o }) as JsonLdObject;
}

export function localBusinessJsonLd(b: {
  /** A more specific schema.org type when known, e.g. "Restaurant", "Hotel", "JewelryStore". */
  type?: string;
  name: string;
  url: string;
  description?: string;
  image?: string[];
  telephone?: string;
  email?: string;
  priceRange?: string;
  address?: PostalAddress;
  geo?: { latitude: number; longitude: number };
  /** e.g. ["Mo-Fr 09:00-18:00"] — only confirmed hours. */
  openingHours?: string[];
  sameAs?: string[];
}): JsonLdObject {
  const { type, address, geo, ...rest } = b;
  return compact({
    "@context": "https://schema.org",
    "@type": type ?? "LocalBusiness",
    ...rest,
    address: address ? { "@type": "PostalAddress", ...address } : undefined,
    geo: geo ? { "@type": "GeoCoordinates", ...geo } : undefined,
  }) as JsonLdObject;
}

export function productJsonLd(p: {
  name: string;
  description?: string;
  image?: string[];
  sku?: string;
  brand?: string;
  url?: string;
  /** Only include an offer when the price is confirmed. */
  offer?: { price: number; priceCurrency: string; availability?: "InStock" | "OutOfStock" | "PreOrder"; url?: string };
}): JsonLdObject {
  const { brand, offer, ...rest } = p;
  return compact({
    "@context": "https://schema.org",
    "@type": "Product",
    ...rest,
    brand: brand ? { "@type": "Brand", name: brand } : undefined,
    offers: offer
      ? { "@type": "Offer", price: offer.price, priceCurrency: offer.priceCurrency, url: offer.url, availability: offer.availability ? `https://schema.org/${offer.availability}` : undefined }
      : undefined,
  }) as JsonLdObject;
}

/** Serialise for a <script type="application/ld+json"> tag, escaping "<" against XSS. */
export function serializeJsonLd(data: JsonLdObject | JsonLdObject[]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
