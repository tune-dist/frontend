import Navbar from '@/components/navbar'
import Footer from '@/components/footer'
import PricingPlansSection from '@/components/pricing-plans-section'
import { fetchActivePlans } from '@/lib/api/fetch-plans.server'
import { toPublicPlan } from '@/lib/public-plans'
import { createPageMetadata } from '@/lib/site-metadata'

// Rebuild at most every 5 minutes so plan changes reach the page.
export const revalidate = 300

export const metadata = createPageMetadata(
  'Music Distribution Pricing from ₹999/Year | Free Starter Plan',
  'Compare KratoLib pricing plans. Free Starter (₹0), Solo Pro (₹999), Growth (₹3,999), Business (₹6,999). 100% earnings on paid plans. No hidden fees. See all features.',
  '/pricing',
)

export default async function PricingPage() {
  const plans = await fetchActivePlans()

  return (
    <>
      <Navbar />
      <PricingPlansSection initialPlans={plans?.map(toPublicPlan) ?? null} />
      <Footer />
    </>
  )
}
