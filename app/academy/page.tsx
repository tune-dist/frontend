import MarketingComingSoonPage from '@/components/marketing-coming-soon-page'
import { createPageMetadata, NOINDEX_ROBOTS } from '@/lib/site-metadata'
import { SECTION_METADATA } from '@/lib/section-metadata'

// Coming Soon page: when it has real content, remove `robots` and add it to app/sitemap.ts.
export const metadata = {
  ...createPageMetadata(
    SECTION_METADATA.academy.title,
    SECTION_METADATA.academy.description,
    '/academy',
  ),
  robots: NOINDEX_ROBOTS,
}

export default function AcademyPage() {
  return (
    <MarketingComingSoonPage
      title={
        <>
          <span className="animated-gradient">Music Distribution Academy</span>{' '}
          - Learn to Release, Promote & Earn from Your Music
        </>
      }
      subtitle="Master the music industry with our comprehensive courses and tutorials."
      comingSoonMessage="We are working hard to bring you the best educational content to help you grow your music career. Stay tuned!"
    />
  )
}
