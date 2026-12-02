# Website information architecture

## Decision

The website serves discovery, experimentation and project communication. Docs serves
maintained usage instructions. Do not put dated event reports in the reference docs.

| Destination | Reader intent | Content |
| --- | --- | --- |
| Home | Understand the product | Overview, scenes, evidence, entry points |
| Features | Check what it can do | Generation, monitoring, sharing, CLI/library, Editor |
| Integrations | Check fit with existing tools | Topology sources, monitoring sources, mapping |
| Docs | Learn and look up | Installation, current usage, reference |
| Playground | Try it | Interactive workspace |
| Blog | Follow the project | Event reports, development stories, release introductions, use cases |
| About | Understand the project | Purpose, identity, design background |
| Community | Participate | Questions, events, contribution, governance and public support |
| Support / For teams | Evaluate commercial help | Deployment, integration and operations services |
| connpass (external) | Participate | Event dates, venues and registration |

Header order: Docs, Features (機能), Integrations (連携), Playground, Blog, Community,
For teams (導入相談). At 1100px and below the links move into a full-screen menu sheet
(a `popover`), which also holds the language and theme switches and the GitHub, X and Discord
links; from 850px the header bar itself keeps only the wordmark, language and menu buttons. About
remains in the footer and contextual links; its URL is unchanged. The footer leads with the
product lockup (`src/lib/assets/brand/logo-lockup.svg`, copied from the product
repository's `assets/logos`; its wordmark is inlined with `currentColor` so it follows dark mode), a one-line summary and the same social links, then
the groups Use Shumoku (Docs, Features, Integrations, Playground, Editor) / Project (About,
Blog, Community, connpass, event quick links) / Support (For teams, Contact). License,
Privacy and analytics preferences sit in a bottom row. Footer copy lives in
`src/lib/content/footer.ts`. Home provides an activity entry point rather than
claiming that unpublished articles are recent news. The shared `sitePages` registry
feeds navigation and the sitemap, including Japanese and English Blog routes.

Community now gathers the existing Discord, GitHub Discussions, Issues, contribution
guides and connpass destinations. connpass alone is not a community hub. No separate
Events, News or Resources page yet: reconsider Events when an on-site archive of
multiple events becomes useful.

## Open-source identity and commercial positioning

Shumoku aims to occupy the space between a community-led OSS project and a
commercial infrastructure product. Do not bury the commercial route in the footer,
or imply that community participation is only for individuals. Keep both paths visible.
This is a positioning decision, not a new pricing, licensing or SLA program.

The Home sequence is hero (real JANOG57 screen and the latest release) → what Shumoku does
(collect, draw, overlay) → treating the network as data → generated diagrams → scenes in operations → adoption → existing integrations → try
and deploy (real commands) → questions → open source with a dated activity log. Details move to Features and Integrations; Home links to each. How the sections are
expressed is recorded in [expression.md](expression.md). The closing section connects
open-source deployment with optional hands-on commercial help.
Community links to commercial support for private/environment-specific work;
Support links back to public community channels and self-service documentation.

[Zabbix](https://www.zabbix.com/) separates Community from Services while presenting
an open-source product for enterprise use. [NetBox Labs](https://netboxlabs.com/)
also exposes community and commercial offerings. Shumoku borrows this separation
of reader intent, not their feature tiers, commercial promises or navigation size.
The wording follows repository `SUPPORT.md`, `COMMERCIAL_SUPPORT.md` and
`GOVERNANCE.md`: no invented enterprise edition, price, response time or warranty.
The existing `/support#enterprise` link remains valid.

## Publishing follow-up

Blog articles are ordinary Markdown bundles: `src/content/blog/<slug>/index.md`
and a sibling `images/` folder. A server-only module reads the sources, parses the YAML
frontmatter for listings, dates and the sitemap, and turns the body into serializable nodes
with unified (remark-parse, remark-gfm, remark-rehype). The article page renders those nodes
with Svelte components, so Markdown is never compiled as Svelte source and raw HTML is dropped.
Relative Markdown images are resolved through an `?enhanced` glob, so every
photo gets responsive AVIF/WebP sources. See the authoring README in `src/content/blog/`.
No CMS or article-specific Svelte code is needed.
The first report uses the supplied Meetup #1 photos and factual captions. Author
credits have not been invented. Untranslated pages show the original text with a
notice, following Docs; the article content itself remains Japanese only.
Community photo selection and assets are independent of article bundles.

Articles are one collection with language, stable slug, title, description, authors,
publication and update dates, and a category from a fixed vocabulary
(`src/lib/blog/categories.ts`). Keep draft content out of lists, sitemap and direct
public routes. Use `/[lang]/blog/[slug]` for articles and `/[lang]/blog/category/[category]`
for category listings; only categories with published articles are generated, so there
are no empty category pages. An article may also carry tags from a second fixed vocabulary
(`src/lib/blog/tags.ts`), listed at `/[lang]/blog/tag/[tag]`. A category says what kind of
article it is; a tag gathers articles of any category around one occasion, first the 2026
advent calendar. Tags are linked from articles and listings, not from the blog navigation.

A standalone external URL in an article becomes a link card, a click-to-load player for
YouTube, Speaker Deck and Docswell, or, for a post on X, X's own embed. The page is served with X's embed markup, a quotation of the post's stored
text, and X's script turns it into the widget as the reader scrolls near; the quotation remains
when X cannot be reached. A Vite plugin resolves OGP and oEmbed data on save in dev
and for missing entries before a build (`bun run blog:embeds` refreshes them) into a
committed cache under `src/lib/blog/embeds/cache/<slug>/` with local thumbnails, keeping
article folders author-only. A build with a complete committed cache makes no network
requests; a failed fetch only warns and falls back to a plain card. Readers contact no
video or slide service until they start a player; a post on X is the exception, decided on
2026-12-02 so that posts appear as X's own widget, and is disclosed on the privacy page. A photo opens in a modal
viewer over the article; its link to the image file still works without JavaScript.
Only advertise language alternates for translations that exist.

Reports should link to the original event, slides or recordings when available,
and the community registration page. Keep the event date distinct from the article's
publication date. Temporary header announcements are promotional links, not archives.

## Research and rationale

Home research, 2026-11-04 (about 40 sites; structure from text, visuals from screenshots):
network-visibility products (NetBrain, IP Fabric, Forward Networks, Auvik, Kentik, Batfish,
containerlab, SuzieQ, Netdisco, Mackerel), diagram tools (D2, Structurizr, Ilograph, mingrammer
Diagrams, Kroki, Excalidraw, tldraw, Eraser, Penrose, Mermaid), open-source sites admired for
their voice (Ghostty, Zed, htmx, SQLite, Caddy, Tauri, Bun, Tailscale, Blender) and older
network-operations sites (MRTG, Smokeping, OpenBSD, Nmap, Wireshark, JANOG, Network Weathermap).
Findings that shaped Home: no network-visibility competitor shows a topology in its hero; the
strongest diagram-tool demo is a small source with its output below it; open-source credibility
comes from verifiable links rather than logo walls; dated releases and news make a project read
as alive; older operations sites put the tool's real output directly under one sentence. See
[expression.md](expression.md).


These are qualitative precedents, not a claim that every OSS site needs the same pages.
The inventory includes footer and related official sites, not only header navigation.

- [Godot Blog / Events](https://godotengine.org/blog/events/) groups announcements
  and reports within a shared Blog; [Events](https://godotengine.org/events/) serves
  participation. [GodotCon US 2025 report](https://godotengine.org/article/godotcon-us-2025-wrapup/)
  demonstrates the dated-report format.
- [Zabbix Summit report](https://blog.zabbix.com/community-coffee-and-code-a-zabbix-summit-2025-recap/31577/)
  is a blog article with event coverage and recordings, rather than product documentation.
- [draw.io](https://www.drawio.com/) prioritizes the tool, documentation and integrations;
  its [Blog](https://www.drawio.com/blog/) provides a compact publishing destination.
- [Kubernetes Community](https://kubernetes.io/community/), [Rust](https://rust-lang.org/)
  and [PostgreSQL](https://www.postgresql.org/) distinguish learning, participation
  and project updates. Their community scale does not imply Shumoku needs all their pages.
- [NetBox Labs](https://netboxlabs.com/), [Zabbix](https://www.zabbix.com/) and
  [Grafana Labs](https://grafana.com/) include enterprise resources such as customer
  stories and services. Do not copy vendor-site complexity without corresponding content.
- [LibreNMS](https://www.librenms.org/) is a compact tool-first counterexample.
  [Mermaid](https://mermaid.js.org/) emphasizes docs and integrations, with related
  publishing and community destinations also on [mermaid.ai](https://mermaid.ai/).

## Layout

The Home adopter strip includes UEC, JANOG57 and JANOG58, linking to each
organization or event. Logos use imported optimized assets and wrap at narrow
widths. JANOG58 uses the supplied navy/orange logo (`01_2-1.png`).

Following the Muller-Brockmann grid skill, new sections reuse `site-container` for
shared outer edges, existing spacing tokens for gutters and a single-column narrow
layout. No new card borders, palette, typography system or decorative grid overlay.

## Language-neutral URLs

Every page lives under `/en` or `/ja`. The same page without the prefix (for example
`/connect`, `/about` or `/blog/<slug>`) redirects to the visitor's language with the same
negotiation as `/`: an explicit language choice in the cookie first, then
`Accept-Language`. Use these URLs for printed QR codes and anywhere the reader's language is
unknown. The query string is kept, so `?utm_source=qr` survives.

The set of redirecting paths is derived from `sitePages`, published articles and their
categories, the same sources as the sitemap. Unknown unprefixed paths stay 404 rather than
redirecting to a 404. Prefixed pages remain prerendered; only the redirect itself runs as a
function, and it is not cached because it depends on the visitor (`Vary: Accept-Language,
Cookie`). Legacy documentation redirects take precedence.

## Exhibition quick links

`/[lang]/connect` is a mobile-first list of direct links to
Discord, connpass, X and the live demo, in that order, with secondary Playground
and About links. It keeps the
standard site header, announcement and footer. The footer links to it; it is not
a primary header destination. Localized copy and destinations live in
`src/lib/content/connect.ts`. The narrow, single-column body uses simple outlined
link buttons with small purpose icons and descriptive labels (such as Community
Discord). There is no extra logo, gradient or full-screen control.
The demo destination matches the existing home hero link.

Below the links, a single email field lets people who want to hear from the maintainers
sign up. The purpose is direct conversation: signup sends one plain-text greeting from
`contact@shumoku.dev` that invites a reply, and the address joins the Resend segment for the
page language ("Shumoku (ja)" or "Shumoku (en)"), later reused for manual event and release
Broadcasts. The form copy and greeting are written natively for each language, not
translated, and are signed by the Shumoku team rather than a person, since any maintainer may
answer replies. The form copy states that
announcements may follow and can be stopped. There is no double opt-in; a honeypot field,
a best-effort per-IP limit and "greet each address only once" keep the form from being
used to mail third parties. The page stays prerendered; the form posts to
`/api/contact`, which answers JSON to the script or redirects back when JavaScript is off.
Copy and the greeting live in `src/lib/content/contact.ts`; Resend calls in
`src/lib/server/contact.ts`. The privacy page documents Resend under `#email`.

Meetup and demo keep the existing Lucide `CalendarDays` and `MonitorPlay`
components. Only Discord and X use inline brand SVGs, matching Lucide’s 20px
rendered size, 24-unit viewBox, 2-unit stroke and rounded caps/joins. Brand path
provenance and the MIT license are in `src/lib/assets/icons/`.

## Blog link cards

Only a bare external URL alone in a top-level paragraph becomes a link card or player; a
labelled link (`[text](url)`) always stays an ordinary link, so authored link text never turns
into a card title or caption. Cards show the page title, site and a stored thumbnail, not the
third-party description. See "Publishing follow-up" for how embed data is resolved.
