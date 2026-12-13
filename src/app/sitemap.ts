import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

// Draft legal pages are left out until they are final (they are noindex).
const routes: { path: string; changeFrequency: "weekly" | "monthly"; priority: number }[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/features", changeFrequency: "monthly", priority: 0.9 },
  { path: "/faq", changeFrequency: "monthly", priority: 0.7 },
  { path: "/support", changeFrequency: "monthly", priority: 0.5 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map(({ path, changeFrequency, priority }) => ({
    // Match the canonical links exactly (home has no trailing slash).
    url: path === "/" ? site.url : `${site.url}${path}`,
    changeFrequency,
    priority,
  }));
}
