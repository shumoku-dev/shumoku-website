import { canPrerender, categoriesOf, publishedPosts, tagsOf } from '#lib/blog/posts.server.ts'
import { locales, sitePages, websiteOrigin } from '#lib/site.ts'
export const prerender = canPrerender
export const GET = () => {
  const list = publishedPosts()
  const entries: { path: string; lastmod?: string }[] = [
    ...sitePages.map((page) => ({ path: page.path })),
    ...categoriesOf(list).map((category) => ({ path: `/blog/category/${category}` })),
    ...tagsOf(list).map((tag) => ({ path: `/blog/tag/${tag}` })),
    ...list.map((post) => ({
      path: `/blog/${post.slug}`,
      lastmod: post.updated ?? post.published,
    })),
  ]
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locales.flatMap((locale) => entries.map(({ path, lastmod }) => `<url><loc>${websiteOrigin}/${locale}${path}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`)).join('')}</urlset>`,
    { headers: { 'content-type': 'application/xml; charset=utf-8' } },
  )
}
