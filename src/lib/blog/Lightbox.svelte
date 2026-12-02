<script lang="ts">
  import { X } from '@lucide/svelte'
  import type { Locale } from '#lib/site.ts'

  // Shows `photo` over the page and clears it when the reader closes it, so closing leaves them
  // where they were. A native modal <dialog> handles Esc, the focus trap and returning focus to the
  // photo that was opened.
  let {
    photo = $bindable(),
    lang,
  }: { photo: { src: string; alt: string } | undefined; lang: Locale } = $props()
  let dialog: HTMLDialogElement | undefined = $state()

  $effect(() => {
    if (photo) dialog?.showModal()
  })
</script>

<dialog
  bind:this={dialog}
  aria-label={photo?.alt || (lang === 'ja' ? '写真' : 'Photo')}
  onclose={() => {
    photo = undefined
  }}
  onclick={(event) => {
    // A click on the picture keeps it open; anywhere else is the backdrop.
    if (!(event.target instanceof HTMLImageElement)) dialog?.close()
  }}
>
  {#if photo}
    <figure>
      <img src={photo.src} alt={photo.alt}>
      {#if photo.alt}
        <figcaption>{photo.alt}</figcaption>
      {/if}
    </figure>
  {/if}
  <button type="button" aria-label={lang === 'ja' ? '閉じる' : 'Close'}>
    <X aria-hidden="true" />
  </button>
</dialog>

<style>
  dialog {
    width: 100vw;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    /* The top row is left to the close button. */
    padding: var(--ui-space-12) var(--ui-space-4) var(--ui-space-4);
    border: 0;
    background: transparent;
    color: #fff;
  }
  /* The picture takes whatever the caption leaves. The dialog's height is known, so that row has a
     definite size and the picture can be limited to it without being stretched or cropped. */
  dialog[open] {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    place-items: center;
    gap: var(--ui-space-3);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.88);
  }
  figure {
    display: contents;
  }
  img {
    max-width: 100%;
    max-height: 100%;
    border-radius: var(--ui-radius);
  }
  figcaption {
    max-width: 44rem;
    font-size: 0.875rem;
    line-height: 1.5rem;
    text-align: center;
  }
  button {
    position: fixed;
    inset: 0 0 auto auto;
    display: grid;
    place-items: center;
    width: var(--ui-space-12);
    height: var(--ui-space-12);
    border: 0;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }
  button:hover {
    background: rgb(255 255 255 / 0.16);
  }
  button:focus-visible {
    outline: 2px solid #fff;
    outline-offset: -2px;
  }
</style>
