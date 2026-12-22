import BlogsPageContent from '@/components/blogs-page-content';
import { fetchPublishedBlogs } from '@/lib/api/fetch-blogs.server';
import { createPageMetadata } from '@/lib/site-metadata'
import { SECTION_METADATA } from '@/lib/section-metadata'

export const metadata = createPageMetadata(
  SECTION_METADATA.blogs.title,
  SECTION_METADATA.blogs.description,
  '/blogs',
)

export default async function BlogsPage() {
  const blogs = await fetchPublishedBlogs();
  return <BlogsPageContent blogs={blogs} />;
}
