import HomePage from '@/components/home-page'
import { fetchActivePlans } from '@/lib/api/fetch-plans.server'
import { jsonLd } from '@/lib/artists/presentation'
import { organizationSchema } from '@/lib/organization-schema'
import { mapPlanToCard } from '@/lib/public-plans'
import { createPageMetadata } from '@/lib/site-metadata'

// Rebuild at most every 5 minutes so plan changes reach the page.
export const revalidate = 300

export const metadata = createPageMetadata(
  'KratoLib: Free Music Distribution | Paid Plans from ₹999/Year',
  'Free music distribution for independent artists. Start at ₹0 and keep 80% of your earnings, or keep 100% on paid plans from ₹999/year.',
  '/',
)

export default async function Home() {
  const plans = await fetchActivePlans()
  const organization = { '@context': 'https://schema.org', ...organizationSchema() }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(organization) }} />
      <HomePage pricingCards={plans?.map(mapPlanToCard) ?? null} />
    </>
  )
}
