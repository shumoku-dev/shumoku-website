import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { embedUrls } from '../markdown.server'
import { cachedSlugs, embedImage, embedLock } from './lock'
import { playerProvider, players, xPost, youtubeVideo } from './providers'
import { postContent } from './resolver'

const root = new URL('../../../content/blog/', import.meta.url)
const slugs = readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)

describe('standalone link detection', () => {
  it('embeds only bare URLs that are alone in a top-level paragraph', () => {
    const urls = embedUrls(
      [
        'https://example.com/bare',
        '',
        '<https://example.com/angle>',
        '',
        '[Label](https://example.com/label)',
        '',
        'Read https://example.com/inline in a sentence.',
        '',
        '- https://example.com/list',
        '',
        '> https://example.com/quote',
        '',
        '[Local](/ja/blog)',
      ].join('\n'),
    )
    expect(urls).toEqual(['https://example.com/bare', 'https://example.com/angle'])
  })
})

describe('player providers', () => {
  it('recognises the supported services', () => {
    expect(playerProvider('https://youtu.be/LD9rUmkCoRU')).toBe('youtube')
    expect(playerProvider('https://speakerdeck.com/user/talk')).toBe('speakerdeck')
    expect(playerProvider('https://www.docswell.com/s/user/ABC123-talk')).toBe('docswell')
    expect(playerProvider('https://github.com/shumoku-dev')).toBeUndefined()
  })
  it('reads YouTube IDs and start times', () => {
    expect(youtubeVideo('https://youtu.be/LD9rUmkCoRU?t=8410')).toEqual({
      id: 'LD9rUmkCoRU',
      start: 8410,
    })
    expect(youtubeVideo('https://www.youtube.com/watch?v=LD9rUmkCoRU&t=1h2m3s')?.start).toBe(3723)
    expect(youtubeVideo('https://www.youtube.com/shorts/LD9rUmkCoRU')?.id).toBe('LD9rUmkCoRU')
    expect(youtubeVideo('https://www.youtube.com/@OSPNjp')).toBeUndefined()
  })
})

describe('posts on X', () => {
  it('recognises the URL of a post, on either domain', () => {
    expect(xPost('https://x.com/shumoku_dev/status/2127752559368471002')).toEqual({
      handle: 'shumoku_dev',
      id: '2127752559368471002',
    })
    expect(xPost('https://twitter.com/shumoku_dev/status/1?s=20')?.handle).toBe('shumoku_dev')
    expect(xPost('https://x.com/shumoku_dev')).toBeUndefined()
    expect(xPost('https://example.com/shumoku_dev/status/1')).toBeUndefined()
  })
  it('reads the text and date out of the oEmbed markup', () => {
    const html =
      '<blockquote class="twitter-tweet"><p lang="ja" dir="ltr">1行目<br><br>A &amp; B ' +
      '<a href="https://x.com/hashtag/shumoku">#shumoku</a> ' +
      '<a href="https://t.co/abc">pic.twitter.com/abc</a></p>&mdash; Shumoku (@shumoku_dev) ' +
      '<a href="https://x.com/shumoku_dev/status/1?ref_src=twsrc%5Etfw">December 1, 2026</a></blockquote>'
    expect(postContent(html)).toEqual({ text: '1行目\n\nA & B #shumoku', published: '2026-12-01' })
    expect(postContent('<blockquote></blockquote>')).toBeUndefined()
  })
})

describe('embed lockfiles', () => {
  it.each(slugs)('caches only URLs that %s still embeds', (slug) => {
    // The dev server and build fetch missing URLs; stale entries mean the cache was edited by hand.
    const urls = embedUrls(readFileSync(new URL(`${slug}/index.md`, root), 'utf8'))
    for (const url of Object.keys(embedLock(slug))) expect(urls).toContain(url)
  })
  it('keeps no cache for deleted articles', () => {
    for (const slug of cachedSlugs()) expect(slugs).toContain(slug)
  })
  it.each(slugs)('only frames allowed hosts and stored thumbnails in %s', (slug) => {
    for (const embed of Object.values(embedLock(slug))) {
      if (embed.type === 'player') {
        const url = new URL(embed.embedUrl)
        expect(url.protocol).toBe('https:')
        expect(players[embed.provider].embedHosts).toContain(url.hostname)
        expect(embed.ratio).toBeGreaterThan(0)
      }
      if (embed.type !== 'post' && embed.image) expect(embedImage(slug, embed.image)).toBeTruthy()
    }
  })
})
