/**
 * X's own embed script, loaded once, when the first post on a page needs it.
 * https://developer.x.com/en/docs/x-for-websites/javascript-api/guides/scripting-loading-and-initialization
 */

interface Widgets {
  /** Turns the `blockquote.twitter-tweet` quotations inside `within` into X's widget. */
  widgets: { load(within: HTMLElement): void }
  ready(callback: (twttr: Widgets) => void): void
}

let loading: Promise<Widgets> | undefined

export function xWidgets() {
  loading ??= new Promise<Widgets>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://platform.twitter.com/widgets.js'
    script.async = true
    script.onload = () => {
      const twttr = (window as { twttr?: Widgets }).twttr
      if (twttr) twttr.ready(resolve)
      else reject(new Error('widgets.js did not define twttr'))
    }
    script.onerror = () => {
      // Let the next post try again.
      loading = undefined
      script.remove()
      reject(new Error('widgets.js could not be loaded'))
    }
    document.head.append(script)
  })
  return loading
}
