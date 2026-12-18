import type { Metadata } from "next";
import { getBlogPostBySlug } from "~/data/blog";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

type Params = { slug: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);

  if (!post) {
    return pageMetadata({
      title: "Blog Post Not Found | RezLens",
      description:
        "The blog post you're looking for doesn't exist or has moved. Browse resume tips, cover letter guides, and career advice on the RezLens blog.",
      path: `/blog/${slug}`,
      noindex: true,
    });
  }

  return pageMetadata({
    title: `${post.title} | RezLens Blog`,
    description: post.excerpt,
    path: `/blog/${slug}`,
    ogType: "article",
  });
}

export default function BlogPostPage() {
  return <PageClient />;
}
