<script lang="ts">
  import { providePhotoViewer } from '#lib/photo-viewer.ts'
  import type { Locale } from '#lib/site.ts'
  import Notice from '#lib/ui/Notice.svelte'
  import ArticleImage from './ArticleImage.svelte'
  import CodeBlock from './CodeBlock.svelte'
  import Embed from './embeds/Embed.svelte'
  import Lightbox from './Lightbox.svelte'
  import { codeTag, embedTag, galleryTag, type MarkdownNode, noticeTag } from './markdown'

  // Renders the nodes made by `markdown.server.ts`. Images and standalone URLs become components;
  // everything else is the HTML element the Markdown describes.
  let { nodes, slug, lang }: { nodes: MarkdownNode[]; slug: string; lang: Locale } = $props()
  const noticeTones: Record<string, 'success' | 'danger'> = {
    tip: 'success',
    warning: 'danger',
    caution: 'danger',
  }
  const voidTags = new Set(['br', 'hr', 'img', 'input', 'wbr'])

  // A photo opens over the article instead of leaving the page.
  let photo: { src: string; alt: string } | undefined = $state()
  providePhotoViewer((opened) => {
    photo = opened
  })
</script>

{#snippet render(nodes: MarkdownNode[])}
  {#each nodes as node}
    {#if typeof node === 'string'}
      {node}
    {:else if node.tag === 'img'}
      <ArticleImage {slug} src={node.attrs?.src ?? ''} alt={node.attrs?.alt} />
    {:else if node.tag === galleryTag}
      {@const images = node.children ?? []}
      <div class="gallery" style:--columns={images.length === 2 || images.length === 4 ? 2 : 3}>
        {#each images as image}
          {#if typeof image !== 'string'}
            <ArticleImage
              {slug}
              src={image.attrs?.src ?? ''}
              alt={image.attrs?.alt}
              sizes="(max-width: 44rem) 50vw, 22rem"
            />
          {/if}
        {/each}
      </div>
    {:else if node.tag === embedTag}
      <Embed {slug} {lang} href={node.attrs?.href ?? ''} />
    {:else if node.tag === codeTag}
      <CodeBlock language={node.attrs?.lang} file={node.attrs?.file} {lang}
        >{@render render(node.children ?? [])}</CodeBlock
      >
    {:else if node.tag === noticeTag}
      <div class="notice">
        <Notice title={node.attrs?.title ?? ''} tone={noticeTones[node.attrs?.kind ?? '']}>
          {@render render(node.children ?? [])}
        </Notice>
      </div>
    {:else if voidTags.has(node.tag)}
      <svelte:element this={node.tag} {...node.attrs} />
    {:else}
      <svelte:element this={node.tag} {...node.attrs}
        >{@render render(node.children ?? [])}</svelte:element
      >
    {/if}
  {/each}
{/snippet}

<div class="article-body">{@render render(nodes)}</div>
<Lightbox bind:photo {lang} />

<style>
  .article-body {
    display: grid;
    gap: var(--ui-space-6);
    line-height: 1.8;
    overflow-wrap: anywhere;
  }
  .article-body :global(h2) {
    margin-block-start: var(--ui-space-4);
    font-size: 1.25rem;
    line-height: 2rem;
    font-weight: 600;
  }
  .article-body :global(h3) {
    font-size: 1.125rem;
    font-weight: 600;
  }
  /* Images on consecutive lines: 2 or 4 make two columns, 3 or more otherwise three. Frames share
     4:3 so the row lines up; clicking still opens the whole photo. */
  .gallery {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    gap: var(--ui-space-4);
  }
  .gallery :global(img) {
    aspect-ratio: 4 / 3;
    object-fit: cover;
  }
  @media (max-width: 640px) {
    .gallery {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ui-space-3);
    }
  }
  .article-body :global(ul) {
    list-style: disc;
    padding-inline-start: 1.5em;
  }
  .article-body :global(ol) {
    list-style: decimal;
    padding-inline-start: 1.5em;
  }
  /* Cards and players style their own links. */
  .article-body :global(:not(.embed) > a) {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  /* A line rather than a surface: the surface belongs to code. */
  .article-body :global(blockquote) {
    display: grid;
    gap: var(--ui-space-3);
    padding: var(--ui-space-1) var(--ui-space-4);
    border-inline-start: 2px solid var(--site-control-line);
  }
  /* The UI kit's Notice at the article's text size; what it says is body text, not an aside. */
  .notice {
    --ui-type-body: 1rem;
    --ui-leading: 1.8rem;
  }
  .notice :global(.ui-notice-description) {
    display: grid;
    gap: var(--ui-space-3);
    color: inherit;
  }
  .article-body :global(:not(pre) > code) {
    padding: 0.125em 0.375em;
    border-radius: var(--ui-radius);
    background: var(--ui-surface);
    font-size: 0.875em;
    box-decoration-break: clone;
    -webkit-box-decoration-break: clone;
  }
  /* Wide tables scroll inside the column instead of widening the page. */
  .article-body :global(table) {
    display: block;
    overflow-x: auto;
    border-collapse: collapse;
    font-size: 0.875rem;
  }
  .article-body :global(:is(th, td)) {
    padding: var(--ui-space-2) var(--ui-space-3);
    border-block-end: 1px solid var(--site-line);
    text-align: start;
  }
  .article-body :global(th) {
    font-weight: 600;
  }
</style>
