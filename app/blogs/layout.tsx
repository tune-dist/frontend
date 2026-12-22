import { createPageMetadata } from '@/lib/site-metadata'
import { SECTION_METADATA } from '@/lib/section-metadata'

// No canonical here: pages inside the section set their own.
export const metadata = createPageMetadata(SECTION_METADATA.blogs.title, SECTION_METADATA.blogs.description)

export default function BlogsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
