import type { Plan, PlanLimits } from '@/lib/api/plans'
import {
  resolveEarningsBadgeClass,
  resolveEarningsLabel,
  resolvePlanCta,
  resolvePlanLimitsSummary,
  resolvePlanPeriodLabel,
  resolvePlanPriceDisplay,
  resolveSupportBadgeLabel,
} from '@/lib/plans-display'

/**
 * The plan fields the public pricing page shows. Anything passed from a server
 * page to a client component ends up in the HTML, so Razorpay ids, field rules
 * and other internal fields must stay out of here.
 */
export type PublicPlan = Pick<
  Plan,
  | 'key'
  | 'title'
  | 'description'
  | 'pricePerYear'
  | 'priceDisplay'
  | 'currency'
  | 'billingPeriod'
  | 'interval'
  | 'period'
  | 'gstPercent'
  | 'gstIncluded'
  | 'royaltyPercent'
  | 'features'
  | 'ctaLabel'
  | 'isPopular'
  | 'supportResponse'
> & { limits: Pick<PlanLimits, 'maxArtists' | 'maxPendingReleases'> }

export function toPublicPlan(plan: Plan): PublicPlan {
  return {
    key: plan.key,
    title: plan.title,
    description: plan.description,
    pricePerYear: plan.pricePerYear,
    // Resolved here so a stale "Custom" label on a priced plan never reaches the page.
    priceDisplay: resolvePlanPriceDisplay(plan),
    currency: plan.currency,
    billingPeriod: plan.billingPeriod,
    interval: plan.interval,
    // Only a fallback for old plans without a billing period.
    period: plan.billingPeriod ? undefined : plan.period,
    gstPercent: plan.gstPercent,
    gstIncluded: plan.gstIncluded,
    royaltyPercent: plan.royaltyPercent,
    features: plan.features,
    ctaLabel: plan.ctaLabel,
    isPopular: plan.isPopular,
    supportResponse: plan.supportResponse,
    limits: {
      maxArtists: plan.limits?.maxArtists ?? 0,
      maxPendingReleases: plan.limits?.maxPendingReleases ?? 0,
    },
  }
}

/** One homepage pricing card, already formatted for display. */
export type PricingCardPlan = {
  key: string
  name: string
  price: string
  period: string
  details: string
  earnings: string
  earningsColor: string
  support: string
  isPopular?: boolean
  buttonText: string
  /** The contact page for "Contact sales" plans, otherwise /pricing. */
  href: string
}

export function mapPlanToCard(plan: Plan): PricingCardPlan {
  const periodLabel = resolvePlanPeriodLabel(plan)
  const cta = resolvePlanCta(plan)

  return {
    key: plan.key,
    name: plan.title,
    price: resolvePlanPriceDisplay(plan),
    period: periodLabel || '/yr',
    details: resolvePlanLimitsSummary(plan),
    earnings: resolveEarningsLabel(plan),
    earningsColor: resolveEarningsBadgeClass(plan),
    support: resolveSupportBadgeLabel(plan),
    isPopular: plan.isPopular,
    buttonText: cta.label,
    href: cta.href.startsWith('/contact') ? cta.href : '/pricing',
  }
}
