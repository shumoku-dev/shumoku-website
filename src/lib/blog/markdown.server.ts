import type { Element, ElementContent } from 'hast'
import { find, html } from 'property-information'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import { parse as parseYaml } from 'yaml'
import type { Locale } from '#lib/site.ts'
import remarkEmbeds from './embeds/remark.ts'
import { highlight } from './highlight.server.ts'
import { codeTag, embedTag, galleryTag, type MarkdownNode, noticeTag } from './markdown.ts'

const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/

/** Splits `index.md` into its YAML frontmatter and the Markdown body. */
export function splitFrontmatter(source: string): { data: unknown; body: string } {
  const match = frontmatter.exec(source)
  return match
    ? { data: parseYaml(match[1]), body: source.slice(match[0].length) }
    : { data: undefined, body: source }
}

const footnoteLabels = {
  ja: { footnoteLabel: '脚注', footnoteBackLabel: '本文に戻る' },
  en: { footnoteLabel: 'Footnotes', footnoteBackLabel: 'Back to content' },
} satisfies Record<Locale, object>

/** GitHub's alert kinds, headed in the article's language. */
const noticeTitles: Record<Locale, Record<string, string>> = {
  ja: { note: '補足', tip: 'ヒント', important: '重要', warning: '注意', caution: '警告' },
  en: {
    note: 'Note',
    tip: 'Tip',
    important: 'Important',
    warning: 'Warning',
    caution: 'Caution',
  },
}

const unsafeUrl = /^\s*(?:javascript|vbscript|data):/i

/** remark-rehype writes a fence as `<pre><code class="language-yaml">` holding one text node. */
function toCodeBlock(pre: Element): MarkdownNode {
  const code = pre.children.find((child) => child.type === 'element')
  const classes = code?.properties.className
  const info =
    (Array.isArray(classes) ? classes : [])
      .map(String)
      .find((name) => name.startsWith('language-'))
      ?.slice('language-'.length) ?? ''
  const [, language, file] = /^([^:]*):?(.*)$/.exec(info) ?? []
  const text = (code?.children ?? [])
    .map((child) => (child.type === 'text' ? child.value : ''))
    .join('')
    .replace(/\n$/, '')
  return {
    tag: codeTag,
    ...(info && { attrs: { ...(language && { lang: language }), ...(file && { file }) } }),
    children: highlight(text, language),
  }
}

/** A quote whose first line is only `[!KIND]`, as on GitHub. Any other quote stays a quote. */
function toNotice(quote: Element, lang: Locale): MarkdownNode | undefined {
  const start = quote.children.findIndex((child) => child.type === 'element')
  const first = quote.children[start]
  if (first?.type !== 'element' || first.tagName !== 'p') return undefined
  const [marker, ...inline] = first.children
  if (marker?.type !== 'text') return undefined
  const match = /^\[!([a-z]+)\][ \t]*(\n|$)/i.exec(marker.value)
  const kind = match?.[1].toLowerCase() ?? ''
  const title = noticeTitles[lang][kind]
  if (!match || !title || (!match[2] && inline.length > 0)) return undefined
  const text = marker.value.slice(match[0].length)
  const rest: ElementContent[] = [
    ...(text ? [{ type: 'text' as const, value: text }] : []),
    ...inline,
  ]
  const children = [
    ...(rest.length > 0 ? [{ ...first, children: rest }] : []),
    ...quote.children.slice(start + 1),
  ].flatMap((child) => toNode(child, lang) ?? [])
  if (children.every((child) => typeof child === 'string' && !child.trim())) return undefined
  return { tag: noticeTag, attrs: { kind, title }, children }
}

/** hast to plain data. Raw HTML in Markdown is dropped by remark-rehype, and script URLs here. */
function toNode(node: ElementContent, lang: Locale): MarkdownNode | undefined {
  if (node.type === 'text') return node.value
  if (node.type !== 'element') return undefined
  if (node.tagName === 'pre') return toCodeBlock(node)
  if (node.tagName === 'blockquote') {
    const notice = toNotice(node, lang)
    if (notice) return notice
  }
  const attrs: Record<string, string> = {}
  for (const [key, value] of Object.entries(node.properties)) {
    if (value === undefined || value === null || value === false) continue
    const info = find(html, key)
    const text =
      value === true
        ? ''
        : Array.isArray(value)
          ? value.join(info.commaSeparated ? ', ' : ' ')
          : `${value}`
    if ((info.attribute === 'href' || info.attribute === 'src') && unsafeUrl.test(text)) continue
    attrs[info.attribute] = text
  }
  const children = node.children.flatMap((child) => toNode(child, lang) ?? [])
  // Images on consecutive lines share a paragraph; two or more of them form a row.
  const images = children.filter((child) => typeof child !== 'string' && child.tag === 'img')
  const onlyImages = children.every(
    (child) => (typeof child === 'string' && !child.trim()) || images.includes(child),
  )
  if (node.tagName === 'p' && images.length > 1 && onlyImages)
    return { tag: galleryTag, children: images }
  return {
    tag: node.tagName,
    ...(Object.keys(attrs).length > 0 && { attrs }),
    ...(children.length > 0 && { children }),
  }
}

function collectEmbeds(nodes: MarkdownNode[], urls: string[] = []) {
  for (const node of nodes) {
    if (typeof node === 'string') continue
    if (node.tag === embedTag && node.attrs?.href) urls.push(node.attrs.href)
    collectEmbeds(node.children ?? [], urls)
  }
  return urls
}

/** Renders a Markdown body (without frontmatter) into serializable nodes. */
export function renderMarkdown(body: string, lang: Locale = 'ja') {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkEmbeds)
    .use(remarkRehype, footnoteLabels[lang])
  const tree = processor.runSync(processor.parse(body))
  const nodes = tree.children.flatMap((child) =>
    child.type === 'doctype' ? [] : (toNode(child, lang) ?? []),
  )
  return { nodes, embeds: [...new Set(collectEmbeds(nodes))] }
}

/** Standalone URLs of an article, for the embed resolver script and tests. */
export const embedUrls = (source: string) => renderMarkdown(splitFrontmatter(source).body).embeds
