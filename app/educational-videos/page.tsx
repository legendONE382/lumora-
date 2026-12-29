import type { Metadata } from "next";
import CategoryPage from "@/components/marketing/CategoryPage";
import JsonLd from "@/components/seo/JsonLd";
import { CATEGORY_PAGES } from "@/lib/marketing/categories";
import { SOCIAL_IMAGE, breadcrumbJsonLd, faqJsonLd, webPageJsonLd } from "@/lib/seo";

const page = CATEGORY_PAGES["educational-videos"];

export const metadata: Metadata = {
  title: page.metaTitle,
  description: page.description,
  keywords: ["educational video maker", "short explainer video", "classroom explainer", "narrated educational video"],
  alternates: { canonical: page.slug },
  openGraph: {
    type: "website",
    url: page.slug,
    title: page.metaTitle,
    description: page.description,
    images: [SOCIAL_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: page.metaTitle,
    description: page.description,
    images: [SOCIAL_IMAGE.url],
  },
};

export default function EducationalVideosPage() {
  return (
    <>
      <JsonLd data={webPageJsonLd({ path: page.slug, name: page.metaTitle, description: page.description })} />
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: page.navLabel, path: page.slug }])} />
      <JsonLd data={faqJsonLd(page.faqs)} />
      <CategoryPage page={page} />
    </>
  );
}
