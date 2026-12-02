<script lang="ts">
  import PageMeta from '#lib/PageMeta.svelte'
  import Frame from '#lib/product/Frame.svelte'
  import type { Locale } from '#lib/site.ts'
  import { authors } from './authors'
  import { type Category, categories } from './categories'
  import DraftBadge from './DraftBadge.svelte'
  import { articleImage } from './images'
  import { formatDate, type Post } from './post'
  import TagLink from './TagLink.svelte'
  import type { Tag } from './tags'

  // Shared by the blog index and the category and tag pages. `current` is the category or tag the
  // page lists. Categories are the tabs; tags sit under them, since they cut across categories.
  let {
    lang,
    title,
    description,
    posts,
    usedCategories,
    usedTags,
    current,
  }: {
    lang: Locale
    title: string
    description: string
    posts: Post[]
    usedCategories: Category[]
    usedTags: Tag[]
    current?: Category | Tag
  } = $props()
  const ja = $derived(lang === 'ja')
  const categoryHref = (category: Category) => `/${lang}/blog/category/${category}`
</script>

<PageMeta {title} {description} />
<main id="main" class="site-container layout-grid blog">
  <header class="span-wide">
    <h1>{title}</h1>
    <p>{description}</p>
  </header>

  <nav class="categories span-wide" aria-label={ja ? 'カテゴリ' : 'Categories'}>
    <a href={`/${lang}/blog`} aria-current={current ? undefined : 'page'}
      >{ja ? 'すべて' : 'All'}</a
    >
    {#each usedCategories as category}
      <a href={categoryHref(category)} aria-current={category === current ? 'page' : undefined}
        >{categories[category][lang]}</a
      >
    {/each}
  </nav>
  {#if usedTags.length}
    <nav class="tags span-wide" aria-label={ja ? 'タグ' : 'Tags'}>
      <span aria-hidden="true">{ja ? 'タグ' : 'Tags'}</span>
      {#each usedTags as tag}
        <TagLink {tag} {lang} current={tag === current} />
      {/each}
    </nav>
  {/if}

  <ol class="posts layout-sub span-wide">
    {#each posts as post}
      {@const href = `/${lang}/blog/${post.slug}`}
      <li class="layout-sub">
        <!-- Media object on wide screens, stacked card on phones. The title link covers the row. -->
        <article lang={post.lang} class="layout-sub">
          {#if post.image}
            <div class="thumbnail">
              <Frame
                src={articleImage(post.slug, post.image)}
                sizes="(max-width: 640px) 100vw, 16rem"
                bare
              />
            </div>
          {/if}
          <div class="text">
            <p class="meta" {lang}>
              {#if post.draft}
                <DraftBadge {lang} />
              {/if}
              <time datetime={post.published}>{formatDate(post.published)}</time>
              <a class="category" href={categoryHref(post.category)}
                >{categories[post.category][lang]}</a
              >
              {#if post.lang !== lang}
                <span>{lang === 'en' ? 'Japanese only' : '英語のみ'}</span>
              {/if}
            </p>
            <h2><a {href}>{post.title}</a></h2>
            <p class="description">{post.description}</p>
            <p class="byline">{post.authors.map((id) => authors[id].name).join(', ')}</p>
            {#if post.tags.length}
              <p class="post-tags" {lang}>
                {#each post.tags as tag}
                  <TagLink {tag} {lang} />
                {/each}
              </p>
            {/if}
          </div>
        </article>
      </li>
    {:else}
      <li class="empty">{ja ? '記事を準備しています。' : 'Articles are on the way.'}</li>
    {/each}
  </ol>
</main>

<style>
  .blog {
    padding-block: var(--layout-section);
  }
  header {
    display: grid;
    gap: var(--ui-space-3);
  }
  h1 {
    font-size: clamp(2rem, 4vw, 2.5rem);
    font-weight: 600;
    line-height: 1.2;
  }
  h1:not(:lang(ja)) {
    letter-spacing: -0.02em;
  }
  header p {
    color: var(--site-muted);
    line-height: 1.8;
  }
  .categories {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ui-space-1) var(--ui-space-6);
    border-block-end: 1px solid var(--site-line);
    font-size: 0.875rem;
  }
  .categories a {
    padding-block: var(--ui-space-2);
    margin-block-end: -1px;
    border-block-end: 2px solid transparent;
    color: var(--site-muted);
  }
  .categories a:hover {
    color: var(--site-fg);
  }
  .categories [aria-current="page"] {
    border-color: var(--site-fg);
    color: var(--site-fg);
    font-weight: 600;
  }
  /* Pulled up towards the tabs: the grid's row gap is meant for sections, and this is one filter. */
  .tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ui-space-2);
    margin-block-start: calc(var(--ui-space-4) - var(--layout-gap, var(--ui-space-4)));
    color: var(--site-muted);
    font-size: 0.8125rem;
  }
  .tags span {
    margin-inline-end: var(--ui-space-1);
  }
  .posts {
    row-gap: 0;
  }
  .posts > li {
    row-gap: 0;
  }
  .posts > li + li {
    border-block-start: 1px solid var(--site-line);
  }
  article {
    position: relative;
    row-gap: var(--ui-space-6);
    padding-block: var(--ui-space-6);
  }
  /* Three columns of thumbnail, six of text. A post without an image reads across all nine. */
  .text {
    display: grid;
    align-content: start;
    gap: var(--ui-space-2);
  }
  .thumbnail {
    grid-column: span 3;
  }
  .thumbnail + .text {
    grid-column: span 6;
  }
  .meta,
  .byline {
    color: var(--site-muted);
    font-size: 0.8125rem;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ui-space-1) var(--ui-space-3);
  }
  .post-tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ui-space-2);
    margin-block-start: var(--ui-space-1);
  }
  /* The category and tags stay their own links above the row-wide title link. */
  .post-tags,
  .category {
    position: relative;
    z-index: 1;
  }
  .category:hover {
    color: var(--site-fg);
    text-decoration: underline;
  }
  h2 {
    font-size: 1.1875rem;
    font-weight: 600;
    line-height: 1.5;
    /* Break Japanese titles between phrases rather than inside words where supported. */
    word-break: auto-phrase;
  }
  h2,
  .description {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  h2 {
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  .description {
    -webkit-line-clamp: 3;
    line-clamp: 3;
    color: var(--site-muted);
    font-size: 0.9375rem;
    line-height: 1.7;
  }
  /* Stretched link: the whole article row opens the post. */
  h2 a::after {
    content: "";
    position: absolute;
    inset: 0;
  }
  article:hover h2 a,
  h2 a:focus-visible {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  h2 a:focus-visible {
    outline: none;
  }
  h2 a:focus-visible::after {
    outline: 2px solid var(--ui-focus);
    outline-offset: var(--ui-space-1);
    border-radius: var(--ui-panel-radius);
  }
  .empty {
    padding-block: var(--ui-space-8);
    color: var(--site-muted);
  }
  /* Below the page breakpoint: a row while it fits, then a stacked card with the photo on top. */
  @container (min-width: 37rem) {
    article:has(.thumbnail) {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    }
    .thumbnail,
    .thumbnail + .text {
      grid-column: auto;
    }
  }
  @container (width < 37rem) {
    article {
      row-gap: var(--ui-space-3);
    }
    .thumbnail {
      margin-block-end: var(--ui-space-1);
    }
    h2 {
      font-size: 1.125rem;
    }
    .description {
      font-size: 0.875rem;
    }
  }
</style>
