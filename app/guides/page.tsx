import MarketingComingSoonPage from '@/components/marketing-coming-soon-page'
import { createPageMetadata, NOINDEX_ROBOTS } from '@/lib/site-metadata'
import { SECTION_METADATA } from '@/lib/section-metadata'

// Coming Soon page: when it has real content, remove `robots` and add it to app/sitemap.ts.
export const metadata = {
  ...createPageMetadata(
    SECTION_METADATA.guides.title,
    SECTION_METADATA.guides.description,
    '/guides',
  ),
  robots: NOINDEX_ROBOTS,
}

export default function GuidesPage() {
  return (
    <MarketingComingSoonPage
      title={
        <>
          <span className="animated-gradient">Music Distribution Guides</span> -
          In-Depth Resources for Independent Artists
        </>
      }
      subtitle="Actionable playbooks for independent artists and record labels."
      comingSoonMessage="Our editorial team is writing amazing articles and industry updates for you. We'll be live very soon!"
    />
  )
}
