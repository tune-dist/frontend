import { Suspense } from 'react'
import Navbar from '@/components/navbar'
import Hero from '@/components/hero'
import Features from '@/components/features'
import HowItWorks from '@/components/how-it-works'
import Testimonials from '@/components/testimonials'
import HomePricingSection from '@/components/home-pricing-section'
import Contact from '@/components/contact'
import FaqSection from '@/components/faq-section'
import Footer from '@/components/footer'
import HomeAuthRedirect from '@/components/home-auth-redirect'
import type { PricingCardPlan } from '@/lib/public-plans'

export default function HomePage({ pricingCards }: { pricingCards: PricingCardPlan[] | null }) {
  return (
    <main className="min-h-screen">
      <HomeAuthRedirect />
      <Navbar />
      <Hero />
      <Features />
      <HowItWorks />
      <Testimonials />
      <HomePricingSection initialPlans={pricingCards} />
      <FaqSection />
      <Suspense fallback={<div className="min-h-[600px] w-full" />}>
        <Contact headingLevel="h2" />
      </Suspense>
      <Footer />
    </main>
  )
}
