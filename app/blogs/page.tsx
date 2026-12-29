import BlogsPageContent from '@/components/blogs-page-content';
import { fetchPublishedBlogs, hasPublishedBlogs } from '@/lib/api/fetch-blogs.server';
import { createPageMetadata, NOINDEX_ROBOTS } from '@/lib/site-metadata'
import { SECTION_METADATA } from '@/lib/section-metadata'

/** Kept out of search while there are no posts; indexable again once one is published. */
export async function generateMetadata() {
  const metadata = createPageMetadata(
    SECTION_METADATA.blogs.title,
    SECTION_METADATA.blogs.description,
    '/blogs',
  )
  // Only when the API confirms there are none: an outage must not de-index the blog.
  const isEmpty = (await hasPublishedBlogs()) === false
  return isEmpty ? { ...metadata, robots: NOINDEX_ROBOTS } : metadata
}

export default async function BlogsPage() {
  const blogs = await fetchPublishedBlogs();
  return <BlogsPageContent blogs={blogs} />;
}
