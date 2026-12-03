import { serializeJsonLd, type JsonLdObject } from "@/lib/seo/jsonld";

/** Structured data tag. Render in a page or layout (server component). */
export function JsonLd({ data }: { data: JsonLdObject | JsonLdObject[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
