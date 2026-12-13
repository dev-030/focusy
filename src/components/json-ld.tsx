import { jsonLd } from "@/lib/seo";

/** Renders schema.org structured data for search engines. */
export function JsonLd({ data }: { data: object | object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(data)} />;
}
