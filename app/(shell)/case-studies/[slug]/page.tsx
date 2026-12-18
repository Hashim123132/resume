import type { Metadata } from "next";
import { getCaseStudyBySlug } from "~/data/caseStudies";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

type Params = { slug: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cs = getCaseStudyBySlug(slug);

  if (!cs) {
    return pageMetadata({
      title: "Case Study Not Found | RezLens",
      description:
        "The case study you're looking for doesn't exist or has moved. Browse all product and engineering case studies from the maker of RezLens.",
      path: `/case-studies/${slug}`,
      noindex: true,
    });
  }

  return pageMetadata({
    title: cs.seoTitle ?? `${cs.title} | RezLens Case Study`,
    description: cs.seoDescription ?? cs.excerpt,
    path: `/case-studies/${slug}`,
    ogType: "article",
  });
}

export default function CaseStudyPage() {
  return <PageClient />;
}
