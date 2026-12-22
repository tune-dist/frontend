import { createPageMetadata } from '@/lib/site-metadata'
import { SECTION_METADATA } from '@/lib/section-metadata'

// No canonical here: pages inside the section set their own.
export const metadata = createPageMetadata(SECTION_METADATA.academy.title, SECTION_METADATA.academy.description)

export default function AcademyLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
