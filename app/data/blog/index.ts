import type { BlogPost } from "./types";

import { post as p01 } from "./posts/post-01";
import { post as p02 } from "./posts/post-02";
import { post as p03 } from "./posts/post-03";
import { post as p04 } from "./posts/post-04";
import { post as p05 } from "./posts/post-05";
import { post as p06 } from "./posts/post-06";
import { post as p07 } from "./posts/post-07";
import { post as p08 } from "./posts/post-08";
import { post as p09 } from "./posts/post-09";
import { post as p10 } from "./posts/post-10";
import { post as p11 } from "./posts/post-11";
import { post as p12 } from "./posts/post-12";
import { post as p13 } from "./posts/post-13";
import { post as p14 } from "./posts/post-14";

export type { BlogPost } from "./types";

// Single source of truth for blog content. To publish a new article, add
// app/data/blog/posts/post-NN.ts and list it here.
export const blogPosts: BlogPost[] = [
    p01,
    p02,
    p03,
    p04,
    p05,
    p06,
    p07,
    p08,
    p09,
    p10,
    p11,
    p12,
    p13,
    p14,
];

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
    return blogPosts.find(post => post.slug === slug);
}
