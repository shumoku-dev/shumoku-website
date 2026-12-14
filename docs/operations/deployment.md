# Deployment and rollback

## Runtime boundary

The site is a SvelteKit application deployed on Vercel. Most localized pages are prerendered.
If a non-draft article has a future `publishTime` (JST on its `published` date) at build time,
the homepage, blog routes and sitemap render on request for that deployment. They check the
server clock on each request. No cron job or new deployment is needed at publication time.
The next build without pending articles prerenders those pages again. Verify the deployed
article returns 404 before publication and 200 afterward in both locales.

Other runtime endpoints include language negotiation (`/` and unprefixed page paths such as
`/connect`), analytics policy, compatibility redirects,
the links-page contact signup, and the legacy layout API.

## Required checks

Run before merging:

```bash
bun install --frozen-lockfile
bun run check
```

Pull requests must pass the same sequence in GitHub Actions and produce a Vercel Preview.

## Vercel project

- Repository: `shumoku-dev/shumoku-website`
- Root directory: repository root
- Framework: SvelteKit
- Install command: `bun install --frozen-lockfile`
- Build command: `bun run build`
- Output directory: automatic
- Node.js: 24
- Environment variables: `RESEND_API_KEY`, `RESEND_CONTACT_SEGMENT_JA` and
  `RESEND_CONTACT_SEGMENT_EN` (see [contact email](contact-email.md)). Every server variable the
  code reads, including Vercel's `VERCEL` and `VERCEL_ENV`, is declared in `src/env.ts`; declare a
  new one there before reading it from `$app/env/private`.

The current production project should be transferred or reconnected only after a Preview from this
repository matches the existing site. Do not disconnect the monorepo deployment first.

## Production verification

Check both `/en` and `/ja`, an unprefixed path such as `/connect`, Playground render/export, legacy documentation redirects, responsive
images, language preference, theme preference, privacy controls, GA4 consent behavior, and Vercel
Web Analytics, and the links-page contact signup. Local and preview analytics are intentionally disabled.

## Rollback

Promote the previous known-good Vercel deployment. Repository rollback is a separate follow-up;
do not force-push `main` to recover production.
