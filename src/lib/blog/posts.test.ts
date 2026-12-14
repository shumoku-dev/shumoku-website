import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { communityPhotos, photoUrl as communityPhotoUrl, photoWidths } from '../community/photos'
import { articleImage } from './images'
import { parsePost } from './post'
import { blogIndex, getPost, publishedPosts, selectPosts } from './posts.server'

describe('Markdown articles', () => {
  it('discovers published articles', () => {
    const { posts, usedCategories } = blogIndex()
    expect(getPost('meetup-1')?.lang).toBe('ja')
    expect(publishedPosts().every((post) => !post.draft)).toBe(true)
    // Vitest runs like the dev server, so drafts are listed there too.
    expect(posts.length).toBeGreaterThanOrEqual(publishedPosts().length)
    expect(new Set(posts.map((post) => post.slug)).size).toBe(posts.length)
    // Category pages exist exactly for categories that have articles.
    expect(new Set(usedCategories)).toEqual(new Set(posts.map((post) => post.category)))
  })
  it('does not find missing articles or traversal paths', () => {
    expect(getPost('missing')).toBeUndefined()
    expect(getPost('../meetup-1')).toBeUndefined()
  })
  it('lists drafts only when asked to', () => {
    const make = (slug: string, published: string, draft: boolean) =>
      parsePost(slug, {
        title: 'T',
        description: 'D',
        published,
        category: 'event',
        authors: ['akitoshi'],
        draft,
      })
    const list = [
      make('old', '2026-01-01', false),
      make('draft', '2026-03-01', true),
      make('new', '2026-02-01', false),
    ]
    expect(selectPosts(list, false).map((post) => post.slug)).toEqual(['new', 'old'])
    expect(selectPosts(list, true).map((post) => post.slug)).toEqual(['draft', 'new', 'old'])
  })
  it('releases at the JST boundary, keeps drafts hidden and preserves unscheduled posts', () => {
    const post = parsePost('scheduled', {
      title: 'T',
      description: 'D',
      published: '2026-12-15',
      publishTime: '07:00',
      category: 'event',
      authors: ['akitoshi'],
    })
    const list = [
      post,
      { ...post, slug: 'hidden', draft: true },
      { ...post, slug: 'regular', publishTime: undefined },
    ]
    const start = Date.parse('2026-12-14T22:00:00Z')
    expect(selectPosts(list, false, start - 1).map((p) => p.slug)).toEqual(['regular'])
    expect(selectPosts(list, true, start - 1)).toHaveLength(3)
    expect(selectPosts(list, false, start).map((p) => p.slug)).toEqual(['regular', 'scheduled'])
    expect(selectPosts(list, false, start + 1)).toHaveLength(2)
  })
  it('validates metadata, dates and draft flags', () => {
    const valid = {
      title: 'Example',
      description: 'Description',
      published: '2026-09-10',
      category: 'event',
      authors: ['akitoshi'],
    }
    expect(parsePost('example', valid)).toMatchObject({ lang: 'ja', draft: false })
    expect(parsePost('example', { ...valid, draft: true }).draft).toBe(true)
    expect(parsePost('example', valid).tags).toEqual([])
    expect(parsePost('example', { ...valid, tags: ['advent-calendar-2026'] }).tags).toEqual([
      'advent-calendar-2026',
    ])
    expect(parsePost('example', { ...valid, updated: '2026-09-12' }).updated).toBe('2026-09-12')
    expect(() => parsePost('Example_1', valid)).toThrow()
    for (const invalid of [
      { ...valid, title: '' },
      { ...valid, published: '2026-02-30' },
      { ...valid, published: new Date() },
      { ...valid, published: undefined },
      { ...valid, updated: '2026-09-01' },
      { ...valid, updated: '2026-9-12' },
      { ...valid, category: undefined },
      { ...valid, category: 'イベント開催記' },
      { ...valid, category: 'toString' },
      { ...valid, tags: 'advent-calendar-2026' },
      { ...valid, tags: ['unknown'] },
      { ...valid, tags: ['advent-calendar-2026', 'advent-calendar-2026'] },
      { ...valid, authors: undefined },
      { ...valid, authors: [] },
      { ...valid, authors: 'akitoshi' },
      { ...valid, authors: ['someone'] },
      { ...valid, authors: ['akitoshi', 'akitoshi'] },
      { ...valid, draft: 'false' },
      ...['7:00', '24:00', '00:60', '', 700].map((publishTime) => ({ ...valid, publishTime })),
      { ...valid, lang: 'xx' },
      { ...valid, image: './images/cover.webp' },
      { ...valid, image: '/cover.webp', imageAlt: 'Cover' },
    ])
      expect(() => parsePost('example', invalid)).toThrow()
  })
  it('resolves colocated images and reports missing files', () => {
    expect(articleImage('meetup-1', './images/group.webp').img.src).toBeTruthy()
    expect(() => articleImage('meetup-1', './images/missing.webp')).toThrow('Missing article image')
    for (const post of blogIndex().posts)
      if (post.image) expect(articleImage(post.slug, post.image)).toBeTruthy()
  })
})

describe('Independent photo collections', () => {
  it('keeps article text and photo choices in one ordinary Markdown file', () => {
    const markdown = readFileSync(
      new URL('../../content/blog/meetup-1/index.md', import.meta.url),
      'utf8',
    )
    expect(markdown).not.toMatch(/<script|PhotoGallery|import /)
    expect(markdown).toContain('./images/laptops.webp')
    const images = [...markdown.matchAll(/!\[([^\]]+)\]\(([^)]+)\)/g)]
    expect(images).toHaveLength(10)
    for (const image of images) {
      expect(image[1].length).toBeGreaterThan(0)
      expect(image[2]).toMatch(/^\.\/images\//)
      expect(existsSync(new URL(`../../content/blog/meetup-1/${image[2]}`, import.meta.url))).toBe(
        true,
      )
      expect(articleImage('meetup-1', image[2])).toBeTruthy()
    }
  })
  it('keeps Community selection and files independent', () => {
    expect(new Set(communityPhotos).size).toBe(communityPhotos.length)
    expect(communityPhotos).not.toContain('laptops')
    for (const id of communityPhotos) {
      for (const width of photoWidths) {
        const url = communityPhotoUrl(id, width)
        expect(url).toMatch(/^\/images\/community\//)
        expect(existsSync(new URL(`../../../static${url}`, import.meta.url))).toBe(true)
      }
    }
  })
})
