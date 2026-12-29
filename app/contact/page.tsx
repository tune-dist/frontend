import { Suspense } from 'react'
import Navbar from '@/components/navbar'
import Footer from '@/components/footer'
import Contact from '@/components/contact'
import { createPageMetadata } from '@/lib/site-metadata'

export const metadata = createPageMetadata(
  'Contact KratoLib | Music Distribution Support',
  'Contact the KratoLib team for help with music distribution, plans, royalties and label partnerships.',
  '/contact',
)

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-background flex flex-col pt-16">
      <Navbar />
      <div className="flex-grow">
        <Suspense fallback={null}>
          <Contact />
        </Suspense>
      </div>
      <Footer />
    </main>
  )
}
