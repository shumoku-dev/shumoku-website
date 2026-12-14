import { error } from '@sveltejs/kit'
import { blogIndex, canPrerender, publishedPosts, tagsOf } from '#lib/blog/posts.server.ts'
import { isTag } from '#lib/blog/tags.ts'
import { locales } from '#lib/site.ts'
import type { EntryGenerator, PageServerLoad } from './$types'

export const prerender = canPrerender

// Only tags with articles get a page; unused tags stay 404.
export const entries: EntryGenerator = () =>
  tagsOf(publishedPosts()).flatMap((tag) => locales.map((lang) => ({ lang, tag })))

export const load: PageServerLoad = ({ params }) => {
  const { posts, usedCategories, usedTags } = blogIndex()
  const { tag } = params
  if (!isTag(tag) || !usedTags.includes(tag)) error(404, 'Tag not found')
  return {
    tag,
    posts: posts.filter((post) => post.tags.includes(tag)),
    usedCategories,
    usedTags,
  }
}
