import axios from 'axios'
import { config } from '@/lib/config'
import type { Plan } from '@/lib/api/plans'
import { isPublicPricingPlan } from '@/lib/plan-keys'
import { sortActivePlans } from '@/lib/plans-display'

/**
 * Active plans for server-rendered pages, in display order.
 *
 * Uses axios on purpose: Next.js caches every 200 response made with `fetch`,
 * including an empty list. Only the finished page is cached (the page's own
 * `revalidate`), so a bad response is never stored as plan data.
 *
 * When the API fails or returns no plans:
 * - on a live site this throws, so Next.js keeps serving the last good page
 *   and tries again;
 * - during a build or in development there is no good page yet, so it returns
 *   null and the browser loads the plans instead.
 */
export async function fetchActivePlans(): Promise<Plan[] | null> {
  try {
    const { data } = await axios.get<Plan[]>(`${config.apiUrl}/plans`, {
      adapter: 'http',
      timeout: 10_000,
    })
    if (!Array.isArray(data)) throw new Error('unexpected response')

    const plans = sortActivePlans(data.filter((plan) => isPublicPricingPlan(plan.key)))
    if (plans.length === 0) throw new Error('no active plans returned')
    return plans
  } catch (error) {
    // Connection errors have no useful message, only a code such as ECONNREFUSED.
    const { message: detail, code } = error as { message?: string; code?: string }
    const message = `Could not load plans on the server: ${code || detail || 'unknown error'}`
    if (isLiveServer()) throw new Error(message)
    console.warn(message)
    return null
  }
}

function isLiveServer(): boolean {
  return process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build'
}
