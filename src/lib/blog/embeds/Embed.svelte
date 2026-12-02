<script lang="ts">
  import type { Locale } from '#lib/site.ts'
  import LinkCard from './LinkCard.svelte'
  import { articleEmbed, embedImage } from './lock'
  import PlayerEmbed from './PlayerEmbed.svelte'
  import PostEmbed from './PostEmbed.svelte'

  // A standalone URL in an article. Until `bun run blog:embeds` records it, the card shows the URL.
  let { slug, lang, href }: { slug: string; lang: Locale; href: string } = $props()
  const embed = $derived(articleEmbed(slug, href))
  const image = $derived(
    embed && embed.type !== 'post' && embed.image ? embedImage(slug, embed.image) : undefined,
  )
</script>

<div class="embed">
  {#if embed?.type === 'player'}
    <PlayerEmbed
      {href}
      provider={embed.provider}
      title={embed.title}
      embedUrl={embed.embedUrl}
      ratio={embed.ratio}
      {image}
      {lang}
    />
  {:else if embed?.type === 'post'}
    <PostEmbed
      {href}
      author={embed.author}
      handle={embed.handle}
      text={embed.text}
      published={embed.published}
      {lang}
    />
  {:else}
    <LinkCard
      {href}
      title={embed?.type === 'card' ? embed.title : href}
      site={embed?.type === 'card' ? embed.site : undefined}
      {image}
    />
  {/if}
</div>
