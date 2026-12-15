/**
 * An article body as serializable data: text, or an HTML element with string attributes. The server
 * turns Markdown into this tree and `ArticleBody.svelte` renders it, so Markdown is never compiled as
 * Svelte source.
 */
export type MarkdownNode =
  | string
  | { tag: string; attrs?: Record<string, string>; children?: MarkdownNode[] }

/** Element that `remarkEmbeds` puts in place of a standalone URL. */
export const embedTag = 'x-embed'

/** A paragraph of two or more images written on consecutive lines, shown side by side. */
export const galleryTag = 'x-gallery'

/**
 * A fenced code block: highlighted `span`s as children, the fence's language in `lang` and the file
 * name of a ```` ```lang:file ```` fence in `file`.
 */
export const codeTag = 'x-code'

/** A `> [!WARNING]` quote: the kind in lower case in `kind`, its heading in `title`. */
export const noticeTag = 'x-notice'
