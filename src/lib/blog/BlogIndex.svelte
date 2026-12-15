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
        <!-- One post to a row, photo beside the text at every width. The title link covers it.
             Tags stay out of the rows: the filter above lists them, and each article shows its own. -->
        <article lang={post.lang} class="layout-sub">
          {#if post.image}
            <div class="thumbnail">
              <Frame
                src={articleImage(post.slug, post.image)}
                sizes="(max-width: 850px) 40vw, 17rem"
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
              <span lang={post.lang}>{post.authors.map((id) => authors[id].name).join(', ')}</span>
              {#if post.lang !== lang}
                <span>{lang === 'en' ? 'Japanese only' : '英語のみ'}</span>
              {/if}
            </p>
            <h2><a {href}>{post.title}</a></h2>
            <p class="description">{post.description}</p>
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
  /* Space separates the rows, not rules: each is a photo's height, so several fit on a screen. */
  .posts {
    row-gap: var(--ui-space-8);
  }
  article {
    position: relative;
  }
  .text {
    display: grid;
    align-content: start;
    gap: var(--ui-space-2);
    min-width: 0;
  }
  .thumbnail {
    grid-column: span 3;
    align-self: center;
  }
  .thumbnail + .text {
    grid-column: span 6;
    align-self: center;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ui-space-1) var(--ui-space-3);
    color: var(--site-muted);
    font-size: 0.8125rem;
  }
  /* The category stays its own link above the row-wide title link. */
  .category {
    position: relative;
    z-index: 1;
  }
  .category:hover {
    color: var(--site-fg);
    text-decoration: underline;
  }
  h2 {
    font-size: 1.25rem;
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
    -webkit-line-clamp: 2;
    line-clamp: 2;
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
  /* Below the page breakpoint the row keeps its shape in its own two columns. On a phone the
     description gives way and the title may run longer, as the photo is small. */
  @container (min-width: 1px) {
    article:has(.thumbnail) {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
      gap: var(--ui-space-6);
    }
    .thumbnail,
    .thumbnail + .text {
      grid-column: auto;
    }
  }
  @container (width < 37rem) {
    .posts {
      row-gap: var(--ui-space-6);
    }
    article:has(.thumbnail) {
      gap: var(--ui-space-4);
    }
    h2 {
      font-size: 1rem;
      -webkit-line-clamp: 3;
      line-clamp: 3;
    }
    .description {
      display: none;
    }
  }
</style>
