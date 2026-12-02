import { posts, usedCategories, usedTags } from '#lib/blog/posts.server.ts'
import type { PageServerLoad } from './$types'

export const prerender = true
export const entries = () => [{ lang: 'en' }, { lang: 'ja' }]

// Articles are listed in both locales; each one is shown in the language it was written in.
export const load: PageServerLoad = () => ({ posts, usedCategories, usedTags })
