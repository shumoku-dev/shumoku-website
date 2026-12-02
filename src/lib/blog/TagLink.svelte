<script lang="ts">
  import type { Locale } from '#lib/site.ts'
  import { type Tag, tags } from './tags'

  // A tag is drawn as an outlined label wherever it appears, so it is not taken for the category,
  // which is plain text. `current` marks the tag whose listing is being read.
  let { tag, lang, current = false }: { tag: Tag; lang: Locale; current?: boolean } = $props()
</script>

<a href={`/${lang}/blog/tag/${tag}`} aria-current={current ? 'page' : undefined}
  >{tags[tag][lang]}</a
>

<style>
  a {
    padding: var(--ui-space-1) var(--ui-space-3);
    border: 1px solid var(--site-line);
    border-radius: var(--ui-radius);
    color: var(--site-muted);
    font-size: 0.8125rem;
    line-height: 1.25rem;
    white-space: nowrap;
  }
  a:hover {
    border-color: var(--site-control-line);
    color: var(--site-fg);
  }
  a[aria-current="page"] {
    border-color: var(--site-fg);
    background: var(--site-fg);
    color: var(--site-bg);
    font-weight: 600;
  }
  a:focus-visible {
    outline: 2px solid var(--ui-focus);
    outline-offset: 2px;
  }
</style>
