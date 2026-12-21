/**
 * Artist photos come from the public CDN in front of the S3 "artists/" prefix
 * (backend ARTIST_MEDIA_BASE_URL). Only that host and path are allowed.
 */
function artistMediaPattern() {
  const raw = process.env.ARTIST_MEDIA_BASE_URL
  if (!raw) return []
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return []
    return [{ protocol: 'https', hostname: url.hostname, pathname: `${url.pathname.replace(/\/$/, '')}/artists/**` }]
  } catch {
    return []
  }
}

function artistMediaHost() {
  try {
    return process.env.ARTIST_MEDIA_BASE_URL ? new URL(process.env.ARTIST_MEDIA_BASE_URL).hostname : ''
  } catch {
    return ''
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    // Inlined at build: lets <ArtistPhoto> optimise only CDN images it is allowed to.
    ARTIST_MEDIA_HOST: artistMediaHost(),
  },
  async redirects() {
    return [
      {
        source: '/upload',
        destination: '/dashboard/upload',
        permanent: true,
      },
    ]
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
      ...artistMediaPattern(),
    ],
  },
}

module.exports = nextConfig

