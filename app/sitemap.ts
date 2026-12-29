import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = await getSiteUrl();
  const lastModified = new Date();

  return [
    { url: `${siteUrl}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/educational-videos`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/documentary-shorts`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/psychology-videos`, lastModified, changeFrequency: "monthly", priority: 0.8 },
  ];
}
