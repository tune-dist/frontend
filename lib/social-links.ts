/**
 * KratoLib's official social profiles, the only place these URLs are kept.
 * Leave a URL empty to hide its icon; fill it in to show the icon in the footer
 * and contact section and to add it to the Organization structured data.
 */
export const SOCIAL_URLS = {
  youtube: 'https://www.youtube.com/@Kratolib',
  instagram: 'https://www.instagram.com/kratolib/',
  facebook: '',
  spotify: '',
  linkedin: 'https://www.linkedin.com/company/kratolib',
  x: '',
} as const satisfies Record<string, string>

export type SocialNetwork = keyof typeof SOCIAL_URLS

/** Every profile URL that is set, for schema.org `sameAs`. */
export function socialProfileUrls(): string[] {
  return Object.values(SOCIAL_URLS).filter((url) => url !== '')
}
