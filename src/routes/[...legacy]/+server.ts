import { blogIndex } from '#lib/blog/posts.server.ts'
import { languageRedirect } from '#lib/i18n/index.ts'
import { localizedPaths } from '#lib/localized-paths.ts'
import type { RequestHandler } from './$types'

function paths() {
  const { posts, usedCategories, usedTags } = blogIndex()
  return localizedPaths(
    posts.map((post) => post.slug),
    usedCategories,
    usedTags,
  )
}

// Ensure legacy paths reach the compatibility hook in Vercel's generated routing.
// A known page without a language prefix (e.g. /connect on a printed QR code) is sent to the
// visitor's language, like the home page. Unknown paths remain 404s; there is no SPA fallback.
export const GET: RequestHandler = ({ request, url }) =>
  paths().has(url.pathname)
    ? languageRedirect(request, url.pathname)
    : new Response('Not found', { status: 404 })
