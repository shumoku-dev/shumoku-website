import { describe, expect, it } from 'vitest'
import type { MarkdownNode } from './markdown'
import { renderMarkdown, splitFrontmatter } from './markdown.server'

const textOf = (node: MarkdownNode): string =>
  typeof node === 'string' ? node : (node.children ?? []).map(textOf).join('')

describe('Markdown rendering', () => {
  it('splits YAML frontmatter from the body', () => {
    const { data, body } = splitFrontmatter('---\ntitle: "A"\nauthors: [akitoshi]\n---\n\nBody\n')
    expect(data).toEqual({ title: 'A', authors: ['akitoshi'] })
    expect(body.trim()).toBe('Body')
  })

  it('keeps Markdown as Markdown, not Svelte or HTML', () => {
    const { nodes } = renderMarkdown(
      'Use {name} and <script>alert(1)</script> [x](javascript:alert(1))',
    )
    expect(JSON.stringify(nodes)).toContain('{name}')
    expect(JSON.stringify(nodes)).not.toContain('script')
    expect(JSON.stringify(nodes)).not.toContain('javascript:')
  })

  it('renders GFM, images and standalone URLs as data', () => {
    const { nodes, embeds } = renderMarkdown(
      [
        '| a | b |',
        '| - | - |',
        '| 1 | 2 |',
        '',
        '![Alt](./images/photo.webp)',
        '',
        'https://example.com/',
      ].join('\n'),
    )
    const json = JSON.stringify(nodes)
    expect(json).toContain('"tag":"table"')
    expect(json).toContain('{"tag":"img","attrs":{"src":"./images/photo.webp","alt":"Alt"}}')
    expect(json).toContain('{"tag":"x-embed","attrs":{"href":"https://example.com/"}}')
    expect(embeds).toEqual(['https://example.com/'])
  })

  it('turns images on consecutive lines into a row', () => {
    const { nodes } = renderMarkdown(
      ['![A](./images/a.webp)', '![B](./images/b.webp)', '', '![C](./images/c.webp)'].join('\n'),
    )
    expect(nodes.filter((node) => typeof node !== 'string')).toEqual([
      {
        tag: 'x-gallery',
        children: [
          { tag: 'img', attrs: { src: './images/a.webp', alt: 'A' } },
          { tag: 'img', attrs: { src: './images/b.webp', alt: 'B' } },
        ],
      },
      { tag: 'p', children: [{ tag: 'img', attrs: { src: './images/c.webp', alt: 'C' } }] },
    ])
    // Text in the paragraph keeps it an ordinary paragraph.
    expect(JSON.stringify(renderMarkdown('![A](./a.webp) and ![B](./b.webp)').nodes)).not.toContain(
      'x-gallery',
    )
  })

  it('labels footnotes in the article language', () => {
    expect(JSON.stringify(renderMarkdown('a[^1]\n\n[^1]: b', 'ja').nodes)).toContain('脚注')
    expect(JSON.stringify(renderMarkdown('a[^1]\n\n[^1]: b', 'en').nodes)).toContain('Footnotes')
  })

  it('highlights a fence without changing its text', () => {
    const source = 'name = "Shumoku" # <b>\n\ncount = 1'
    const [block] = renderMarkdown(`\`\`\`hcl\n${source}\n\`\`\``).nodes
    expect(block).toMatchObject({ tag: 'x-code', attrs: { lang: 'hcl' } })
    expect(JSON.stringify(block)).toContain('color:var(--code-token-')
    expect(textOf(block)).toBe(source)
  })

  it('keeps a fence in an unknown language, or none, as plain text', () => {
    expect(renderMarkdown('```unknown\na\nb\n```').nodes).toEqual([
      { tag: 'x-code', attrs: { lang: 'unknown' }, children: ['a\nb'] },
    ])
    expect(renderMarkdown('```\na\n```').nodes).toEqual([{ tag: 'x-code', children: ['a'] }])
  })

  it('reads a file name after the language of a fence', () => {
    expect(renderMarkdown('```hcl:envs/main.tf\na\n```').nodes[0]).toMatchObject({
      attrs: { lang: 'hcl', file: 'envs/main.tf' },
    })
    expect(renderMarkdown('```:.env\na\n```').nodes).toEqual([
      { tag: 'x-code', attrs: { file: '.env' }, children: ['a'] },
    ])
  })

  it('turns a GitHub alert into a notice in the article language', () => {
    const source = '> [!WARNING]\n> Back up `/data`.\n>\n> - first'
    const [notice] = renderMarkdown(source, 'ja').nodes
    expect(notice).toMatchObject({ tag: 'x-notice', attrs: { kind: 'warning', title: '注意' } })
    expect(textOf(notice)).not.toContain('[!')
    expect(textOf(notice)).toContain('Back up /data.')
    expect(JSON.stringify(notice)).toContain('"tag":"ul"')
    expect(renderMarkdown(source, 'en').nodes[0]).toMatchObject({ attrs: { title: 'Warning' } })
    expect(renderMarkdown('> [!NOTE]\n>\n> a').nodes[0]).toMatchObject({ tag: 'x-notice' })
  })

  it('keeps other quotes as quotes', () => {
    for (const source of ['> a', '> [!OTHER]\n> a', '> [!NOTE] a', '> [!NOTE]**a**', '> [!NOTE]'])
      expect(renderMarkdown(source).nodes[0]).toMatchObject({ tag: 'blockquote' })
  })
})
