import { createPageMetadata } from '@/lib/site-metadata'
import { SECTION_METADATA } from '@/lib/section-metadata'

// No canonical here: pages inside the section set their own.
export const metadata = createPageMetadata(SECTION_METADATA.guides.title, SECTION_METADATA.guides.description)

export default function GuidesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
