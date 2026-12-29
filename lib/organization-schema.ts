import { SITE_URL } from '@/lib/site-metadata'
import { socialProfileUrls } from '@/lib/social-links'

/** schema.org Organization entry shared by every page with structured data. The address matches the footer. */
export function organizationSchema() {
  return {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#org`,
    name: 'KratoLib',
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    email: 'info@kratolib.com',
    address: {
      '@type': 'PostalAddress',
      streetAddress: '4044, The Retail Park, Rajyash City, Bopal',
      addressLocality: 'Ahmedabad',
      addressRegion: 'Gujarat',
      postalCode: '380058',
      addressCountry: 'IN',
    },
    sameAs: socialProfileUrls(),
  }
}
