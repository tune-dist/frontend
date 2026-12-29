import { afterEach, describe, expect, it, vi } from 'vitest'
import sitemap from '@/app/sitemap'
import { generateMetadata as blogsMetadata } from '@/app/blogs/page'
import { metadata as academy } from '@/app/academy/page'
import { metadata as guides } from '@/app/guides/page'
import { socialLinks } from '@/components/social-icons'
import { organizationSchema } from './organization-schema'

vi.mock('@/components/blogs-page-content', () => ({ default: () => null }))
vi.mock('@/components/marketing-coming-soon-page', () => ({ default: () => null }))

const noindex = { index: false, follow: true }

/** Answers /blogs as given; everything else is an empty list. */
function stubApi(blogs: () => Response) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => (String(url).endsWith('/blogs') ? blogs() : Response.json([]))))
}
const sitemapPaths = async () => (await sitemap()).map((entry) => new URL(entry.url).pathname)

afterEach(() => vi.unstubAllGlobals())

describe('pages without content stay out of search', () => {
  it('academy and guides are noindex and not in the sitemap', async () => {
    stubApi(() => Response.json([]))
    expect(academy.robots).toEqual(noindex)
    expect(guides.robots).toEqual(noindex)
    const paths = await sitemapPaths()
    expect(paths).not.toContain('/academy')
    expect(paths).not.toContain('/guides')
  })

  it('blogs follows whether a post is published', async () => {
    stubApi(() => Response.json([]))
    expect((await blogsMetadata()) as object).toMatchObject({ robots: noindex })
    expect(await sitemapPaths()).not.toContain('/blogs')

    stubApi(() => Response.json([{ slug: 'first' }]))
    expect((await blogsMetadata()) as object).not.toHaveProperty('robots')
    expect(await sitemapPaths()).toContain('/blogs')
  })

  it('an API failure does not de-index the blog', async () => {
    stubApi(() => new Response('', { status: 500 }))
    expect((await blogsMetadata()) as object).not.toHaveProperty('robots')
  })
})

describe('social links', () => {
  it('shows only networks with a URL, and uses the same ones for sameAs', () => {
    expect(socialLinks.map((l) => l.label)).toEqual(['YouTube', 'Instagram', 'LinkedIn'])
    expect(socialLinks.every((l) => l.href.startsWith('https://'))).toBe(true)
    expect([...organizationSchema().sameAs].sort()).toEqual(socialLinks.map((l) => l.href).sort())
  })
})
