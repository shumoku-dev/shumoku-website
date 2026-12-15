import { createCssVariablesTheme, createHighlighterCoreSync } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import diff from 'shiki/langs/diff.mjs'
import hcl from 'shiki/langs/hcl.mjs'
import json from 'shiki/langs/json.mjs'
import shell from 'shiki/langs/shellscript.mjs'
import terraform from 'shiki/langs/terraform.mjs'
import yaml from 'shiki/langs/yaml.mjs'
import type { MarkdownNode } from './markdown.ts'

const theme = createCssVariablesTheme({ name: 'article', variablePrefix: '--code-' })
const foreground = 'var(--code-foreground)'

let highlighter: ReturnType<typeof createHighlighterCoreSync> | undefined

/**
 * Colors code on the server, so no highlighter reaches the browser. Colors are the `--code-*`
 * variables of `CodeBlock.svelte`, which follow the site theme. A language that is not registered
 * here stays plain text.
 */
export function highlight(code: string, language?: string): MarkdownNode[] {
  highlighter ??= createHighlighterCoreSync({
    themes: [theme],
    langs: [diff, hcl, json, shell, terraform, yaml],
    engine: createJavaScriptRegexEngine(),
  })
  if (!language || !highlighter.getLoadedLanguages().includes(language)) return [code]
  const { tokens } = highlighter.codeToTokens(code, { lang: language, theme: 'article' })
  return tokens.flatMap((line, index) => [
    ...(index > 0 ? ['\n'] : []),
    ...line.map((token) =>
      !token.color || token.color === foreground
        ? token.content
        : { tag: 'span', attrs: { style: `color:${token.color}` }, children: [token.content] },
    ),
  ])
}
