<script lang="ts">
  import { Check, Copy } from '@lucide/svelte'
  import type { Snippet } from 'svelte'
  import type { Locale } from '#lib/site.ts'
  import Button from '#lib/ui/Button.svelte'

  // A fenced code block. `children` is the code, already highlighted by `highlight.server.ts`.
  interface Props {
    language?: string
    file?: string
    lang: Locale
    children: Snippet
  }
  let { language, file, lang, children }: Props = $props()

  const names: Record<string, string> = {
    bash: 'Shell',
    diff: 'Diff',
    hcl: 'HCL',
    json: 'JSON',
    sh: 'Shell',
    terraform: 'Terraform',
    tf: 'Terraform',
    yaml: 'YAML',
    yml: 'YAML',
    zsh: 'Shell',
  }
  // A file name says more than the language, so it takes the label's place. `text`, or no language,
  // is output to read: without a file name it gets no header and no copy button.
  const name = $derived(
    file ?? (language && language !== 'text' ? (names[language] ?? language) : undefined),
  )
  const label = $derived(lang === 'ja' ? 'コピー' : 'Copy')
  const copiedLabel = $derived(lang === 'ja' ? 'コピーしました' : 'Copied')

  let code: HTMLElement | undefined = $state()
  let copied = $state(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  $effect(() => () => clearTimeout(timer))

  async function copy() {
    try {
      await navigator.clipboard.writeText(code?.textContent ?? '')
      copied = true
      clearTimeout(timer)
      timer = setTimeout(() => (copied = false), 2000)
    } catch {
      /* Clipboard access can be refused; the code stays selectable. */
    }
  }
</script>

<figure class="code-block">
  {#if name}
    <figcaption {lang}>
      <span class:file>{name}</span>
      <Button variant="ghost" size="compact" onclick={copy}>
        {#if copied}
          <Check size={16} aria-hidden="true" />
        {:else}
          <Copy size={16} aria-hidden="true" />
        {/if}
        {label}
      </Button>
      <span class="status" role="status">{copied ? copiedLabel : ''}</span>
    </figcaption>
  {/if}
  <pre><code bind:this={code}>{@render children()}</code></pre>
</figure>

<style>
  .code-block {
    --code-foreground: var(--site-fg);
    --code-token-comment: var(--site-muted);
    --code-token-punctuation: var(--site-muted);
    --code-token-keyword: var(--site-accent);
    --code-token-function: var(--site-accent);
    --code-token-string: var(--brand-lime-700);
    --code-token-string-expression: var(--brand-lime-700);
    --code-token-constant: var(--ui-focus);
    --code-token-parameter: var(--site-fg);
    --code-token-link: var(--ui-focus);
    --code-token-inserted: var(--site-accent);
    --code-token-deleted: var(--ui-danger);
    --code-token-changed: var(--ui-focus);
    position: relative;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    border-radius: var(--layout-media-radius);
    background: var(--ui-surface);
  }
  :global(.dark) .code-block {
    --code-token-string: var(--brand-lime-300);
    --code-token-string-expression: var(--brand-lime-300);
  }
  figcaption {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--ui-space-1) var(--ui-space-1) var(--ui-space-1) var(--ui-space-4);
    border-block-end: 1px solid var(--site-line);
    color: var(--site-muted);
    font-size: 0.8125rem;
    line-height: 1.25rem;
  }
  .file {
    min-width: 0;
    color: var(--site-fg);
    font-family: ui-monospace, monospace;
    overflow-wrap: anywhere;
  }
  pre:focus-visible {
    outline: 2px solid var(--ui-focus);
    outline-offset: -2px;
  }
  .status {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  pre {
    padding: var(--ui-space-3) var(--ui-space-4);
    overflow-x: auto;
    font-size: 0.875rem;
    line-height: 1.7;
    tab-size: 2;
  }
</style>
