import { config } from '@/lib/config';
import type { Blog, BlogListItem } from '@/lib/api/blogs';

/** Published posts, or null when the API could not be read. */
async function getPublishedBlogs(init: RequestInit): Promise<BlogListItem[] | null> {
  try {
    const response = await fetch(`${config.apiUrl}/blogs`, init);

    if (!response.ok) {
      return null;
    }

    const blogs = await response.json();
    return Array.isArray(blogs) ? blogs : null;
  } catch {
    return null;
  }
}

export async function fetchPublishedBlogs(): Promise<BlogListItem[]> {
  return (await getPublishedBlogs({ cache: 'no-store' })) ?? [];
}

/**
 * Whether any post is published, or null when the API could not be read.
 * Pass `revalidate` (seconds) from cached routes such as the sitemap.
 */
export async function hasPublishedBlogs(revalidate?: number): Promise<boolean | null> {
  const blogs = await getPublishedBlogs(
    revalidate === undefined ? { cache: 'no-store' } : { next: { revalidate } },
  );
  return blogs === null ? null : blogs.length > 0;
}

export async function fetchBlogBySlug(slug: string): Promise<Blog | null> {
  try {
    const response = await fetch(`${config.apiUrl}/blogs/${slug}`, {
      cache: 'no-store',
    });

    if (!response.ok) {
      return null;
    }

    return response.json();
  } catch {
    return null;
  }
}
