import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import { fetchActivePlans } from './fetch-plans.server'
import { mapPlanToCard, toPublicPlan } from '@/lib/public-plans'
import { resolvePlanCta } from '@/lib/plans-display'
import type { Plan } from '@/lib/api/plans'

const plan = (over: Partial<Plan>): Plan =>
  ({
    _id: 'internal-id',
    key: 'solo',
    title: 'Solo Pro',
    pricePerYear: 999,
    priceDisplay: '₹999',
    billingPeriod: 'yearly',
    royaltyPercent: 0,
    isActive: true,
    displayOrder: 1,
    razorpayPlanId: 'plan_secret',
    fieldRules: { title: { allow: true } },
    limits: { maxArtists: 1, maxPendingReleases: 999999, maxStorageGB: 5, allowConcurrent: true, allowedFormats: [] },
    ...over,
  }) as Plan

const free = plan({ key: 'free', title: 'Free Starter', pricePerYear: 0, priceDisplay: '₹0', royaltyPercent: 20, displayOrder: 0 })
const enterprise = plan({ key: 'enterprise', title: 'Enterprise', pricePerYear: 79999, priceDisplay: 'Custom', period: ' pricing', displayOrder: 4 })

describe('fetchActivePlans', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('returns public active plans in display order', async () => {
    vi.spyOn(axios, 'get').mockResolvedValue({
      data: [enterprise, plan({ key: 'artist_addon' }), plan({ key: 'old', isActive: false }), free],
    })
    expect((await fetchActivePlans())?.map((p) => p.key)).toEqual(['free', 'enterprise'])
  })

  it.each([
    ['an error', () => Promise.reject(new Error('down'))],
    ['an empty list', () => Promise.resolve({ data: [] })],
  ])('on %s: throws on a live server, returns null during a build', async (_name, respond) => {
    vi.spyOn(axios, 'get').mockImplementation(respond as never)
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PHASE', 'phase-production-server')
    await expect(fetchActivePlans()).rejects.toThrow('Could not load plans')
    vi.stubEnv('NEXT_PHASE', 'phase-production-build')
    await expect(fetchActivePlans()).resolves.toBeNull()
  })
})

describe('public plan data', () => {
  it('leaves out Razorpay ids and other internal fields', () => {
    const json = JSON.stringify(toPublicPlan(plan({})))
    for (const hidden of ['razorpay', 'plan_secret', 'internal-id', 'fieldRules', 'maxStorageGB']) {
      expect(json).not.toContain(hidden)
    }
  })

  it('shows the Enterprise price from pricePerYear, never "Custom"', () => {
    expect(toPublicPlan(enterprise).priceDisplay).toBe('₹79,999')
    expect(JSON.stringify(toPublicPlan(enterprise))).not.toContain('Custom')
    expect(mapPlanToCard(enterprise)).toMatchObject({ price: '₹79,999', period: '/yr', earnings: 'Keep 100% of earnings' })
  })

  it('sends Enterprise "Contact sales" to the contact page even though it has a price', () => {
    const contactSales = { ...enterprise, ctaLabel: 'Contact sales' }
    expect(resolvePlanCta(contactSales)).toEqual({ label: 'Contact sales', href: '/contact?plan=Enterprise' })
    expect(mapPlanToCard(contactSales).href).toBe('/contact?plan=Enterprise')
    expect(mapPlanToCard(free).href).toBe('/pricing')
    expect(resolvePlanCta(plan({ ctaLabel: 'Get Solo Pro' })).href).toBe('/auth?plan=solo')
  })

  it('shows 80% on the free plan', () => {
    expect(mapPlanToCard(free).earnings).toBe('Keep 80% of earnings')
  })
})
