import type { Metadata } from "next";

export const SITE_NAME = "RezLens";
export const SITE_URL = "https://rezlens.app";
export const DEFAULT_OG_IMAGE = "/social-preview.png";

type PageMetadataInput = {
    title: string;
    description: string;
    /** App Router path, e.g. "/pricing" or "/blog/my-post". Resolved against metadataBase. */
    path?: string;
    ogType?: "website" | "article";
    /** Exclude from search index (private/auth/account pages). */
    noindex?: boolean;
};

/**
 * Builds self-canonical Metadata for a route. Canonical, Open Graph and Twitter
 * fields are derived from `metadataBase` in app/layout.tsx, so images resolve to
 * https://rezlens.app/social-preview.png (never localhost).
 */
export function pageMetadata({
    title,
    description,
    path = "/",
    ogType = "website",
    noindex = false,
}: PageMetadataInput): Metadata {
    return {
        title,
        description,
        alternates: {
            canonical: path,
        },
        ...(noindex
            ? {
                  robots: {
                      index: false,
                      follow: false,
                  },
              }
            : {}),
        openGraph: {
            title,
            description,
            url: path,
            siteName: SITE_NAME,
            type: ogType,
            images: [DEFAULT_OG_IMAGE],
        },
        twitter: {
            card: "summary_large_image",
            title,
            description,
            images: [DEFAULT_OG_IMAGE],
        },
    };
}
