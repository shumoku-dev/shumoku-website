import type { Locale } from '#lib/site.ts'

/**
 * Fixed vocabulary for `tags:` in article frontmatter, with labels for each UI locale. A category
 * says what kind of article it is; a tag gathers articles of any kind around one occasion.
 */
export const tags = {
  'advent-calendar-2026': { ja: 'アドベントカレンダー2026', en: 'Advent Calendar 2026' },
} satisfies Record<string, Record<Locale, string>>

export type Tag = keyof typeof tags

export const isTag = (value: unknown): value is Tag =>
  typeof value === 'string' && Object.hasOwn(tags, value)
