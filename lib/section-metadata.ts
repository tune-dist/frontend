/**
 * Titles and descriptions of the section landing pages. Shared by each section
 * layout (default for pages inside it) and its landing page (which adds the
 * canonical). The canonical is never set in a layout: blog posts sit under
 * the blogs layout and would inherit /blogs.
 */
export const SECTION_METADATA = {
  academy: {
    title: 'Music Distribution Academy | Learn & Grow | Courses | KratoLib',
    description:
      'Free music distribution courses and learning modules. Learn how to release music, promote on streaming platforms, manage royalties, and build your fanbase.',
  },
  blogs: {
    title: 'Music Distribution Blog | Guides, Tips & Artist Stories | KratoLib',
    description:
      'Read KratoLib blog for music distribution guides, artist tips, industry insights, and success stories. Learn how to release, promote, and earn from your music.',
  },
  guides: {
    title: 'Music Distribution Guides | Free Resources for Artists | KratoLib',
    description:
      'In-depth guides for independent musicians. Music distribution, copyright, artist rights, marketing strategies. Free downloadable resources and templates.',
  },
} as const
