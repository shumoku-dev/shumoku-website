<script lang="ts">
  import { formatDate } from '#lib/blog/post.ts'
  import type { Locale } from '#lib/site.ts'
  import { xWidgets } from './x-widgets'

  // X's own embed, as publish.x.com hands it out: a quotation of the post that X's script turns
  // into its widget. The quotation is what the page is served with, so the post reads without
  // JavaScript, and it is what remains when X cannot be reached or the post is gone.
  let {
    href,
    author,
    handle,
    text,
    published,
    lang,
  }: {
    href: string
    author: string
    handle: string
    text: string
    published?: string
    lang: Locale
  } = $props()
  let root: HTMLElement | undefined = $state()

  // X is contacted for a post the reader is about to reach, not for every post on the page.
  $effect(() => {
    if (!root) return
    const post = root
    const nearby = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        nearby.disconnect()
        const dark = document.documentElement.classList.contains('dark')
        post.querySelector('blockquote')?.setAttribute('data-theme', dark ? 'dark' : 'light')
        xWidgets().then(
          (twttr) => twttr.widgets.load(post),
          () => undefined,
        )
      },
      { rootMargin: '100% 0px' },
    )
    nearby.observe(post)
    return () => nearby.disconnect()
  })
</script>

<div class="x-post" bind:this={root}>
  <blockquote class="twitter-tweet" data-dnt="true" data-lang={lang} data-align="center">
    <p>{text}</p>
    <footer>
      <span>{author} (@{handle})</span><a {href}>{published ? formatDate(published) : 'X'}</a>
    </footer>
  </blockquote>
</div>

<style>
  blockquote {
    display: grid;
    gap: var(--ui-space-2);
    margin: 0;
    padding-inline-start: var(--ui-space-4);
    border-inline-start: 2px solid var(--site-line);
  }
  /* The post's own line breaks are part of what it says. */
  p {
    margin: 0;
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  footer {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--ui-space-2);
    color: var(--site-muted);
    font-size: 0.8125rem;
  }
  /* Without this the frame is painted opaque white on the dark theme, behind its rounded corners. */
  .x-post :global(iframe) {
    color-scheme: light;
  }
</style>
