import { error } from '@sveltejs/kit'
import { isCategory } from '#lib/blog/categories.ts'
import { blogIndex, canPrerender, categoriesOf, publishedPosts } from '#lib/blog/posts.server.ts'
import { locales } from '#lib/site.ts'
import type { EntryGenerator, PageServerLoad } from './$types'

export const prerender = canPrerender

// Only categories with articles get a page; empty categories stay 404.
export const entries: EntryGenerator = () =>
  categoriesOf(publishedPosts()).flatMap((category) => locales.map((lang) => ({ lang, category })))

export const load: PageServerLoad = ({ params }) => {
  const { posts, usedCategories, usedTags } = blogIndex()
  const { category } = params
  if (!isCategory(category) || !usedCategories.includes(category)) error(404, 'Category not found')
  return {
    category,
    posts: posts.filter((post) => post.category === category),
    usedCategories,
    usedTags,
  }
}
