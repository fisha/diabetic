---
name: website-launch-check
description: Audit the Stedio website (stedio.io, fisha/diabetic-web) for SEO, GEO/AEO (AI answer engines) and accessibility, and keep the launch-day list for opening it to search engines. Use for any PR that adds or changes a public website page, its metadata, sitemap, robots, structured data or copy, and before Guy opens the site to the world.
---

# Website launch check (SEO, GEO, accessibility)

Guy, 12 Dec 2026 (PM-866): the website is reviewed for accessibility, SEO and GEO before it opens to the world, and
every later website PR keeps it that way. Run this skill together with `accessibility-check` (the legal bar,
WCAG 2.2 AA), `regulatory-check` (every word of copy) and `privacy-compliance`.

Installed helpers to lean on when the session has them (they are plugins, not in this repository): `seo-audit:
technical-seo-code-audit`, `seo-audit:seo-page-audit`, `seo-aeo-geo-ultimate:seo-geo`, `seo-aeo`, `seo-schema`,
`seo-hreflang`, `seo-sitemap`, `design:accessibility-review`, and `web-design-guidelines` in this folder. The Stedio
rules below win over them.

## Fixed rules (never change without Guy)

- **The site is open to search engines since 13 Dec 2026** (Guy, PM-910): the public pages in `SITEMAP_PAGES` are
  indexable on `stedio.io` only. Every other host (app.stedio.io, Cloud Run, fly.dev) says `noindex, nofollow`, and so
  do the private pages on every host, each with a header (`apps/web/next.config.ts`) and a robots meta tag
  (`src/seo/private-pages.ts`, `test/private-pages.test.ts`). A new private page joins `PRIVATE_SOURCES` and sets
  `PRIVATE_ROBOTS`; the shared layout never sets robots.
- **/get and /install are never indexable, even after launch** (`src/seo/never-indexed.ts`, `test/never-indexed.test.ts`).
  They are never in the sitemap, never in llms.txt, and robots.txt never blocks them (a blocked page hides its noindex).
- **Never in the sitemap or llms.txt**: the demo (open only to approved people, never indexed; Guy, 13 Dec 2026),
  sign-in, sign-up, `/app`, dashboard, clinic area, admin (`src/seo/sitemap-pages.ts`).
- English is the default, Hebrew the second language: every public page exists in both, with `hreflang` en, he and
  `x-default` (= English) on the page and in the sitemap.
- Copy is marketing: it never reveals algorithms, names no prices ("free during the waiting list", and nothing about
  price on the clinics page), says "not a medical device" only in the footer copyright row (PM-630), and makes no
  medical claim (`regulatory-check`). The audience is mostly American.
- Structured data and llms.txt only repeat what the page visibly shows: no prices or `Offer`, no medical schema
  (`MedicalWebPage`, `Drug`, `MedicalCondition`), no reviews or ratings, no invented facts (PM-462).
- No accessibility overlay widget, ever (`accessibility-check`).

## How to run

1. Build from a full checkout (`git clone --recurse-submodules`; the site needs `packages/*`): `cd apps/web && pnpm
   build && pnpm start -p 3200`. The live site may be unreachable from the cloud proxy; the local build is the source
   of truth. Never run prettier on `apps/web`.
2. For every public page in `SITEMAP_PAGES` (`src/seo/sitemap-pages.ts`), in `/en` and `/he`, collect with Playwright:
   status, `<title>` (length), meta description (length, unique), canonical, hreflang links, `html lang`/`dir`, the
   heading outline (one `h1`), Open Graph and Twitter tags, JSON-LD (parses, types), images without `alt`, word count.
3. Fetch `/robots.txt`, `/sitemap.xml`, `/llms.txt`, a missing page (expect 404) and `/` (expect a redirect to `/en`,
   `/he` with `CF-IPCountry: IL`, or the language chosen with the switch).
4. Run axe-core and the keyboard pass from `accessibility-check` on the same pages.
5. Report each finding as pass / at risk / fail with file and line, and fix the clear-cut ones in the same PR.

## SEO checklist

- Title 30-65 characters, says what the page is, ends `· Stedio`; unique per page and language.
- Meta description 70-160 characters, unique; built from text the page shows (`src/seo/page-metadata.ts`
  `snippet()` takes whole sentences of a legal page's lead; landing pages use `web.<prefix>_desc`).
- Canonical = the page's own language URL on `https://stedio.io`; hreflang en/he/x-default; both languages point at
  each other. Helpers: `pageMetadata()` (home, demo, legal) and `landingMetadata()` (landing pages).
- One `h1` that names the topic in words people search (the home `h1` starts with the `home_title` line above the
  slogan, Guy 13 Dec 2026). Headings in
  order inside `main` (the cookie card's `h2` before the `h1` is accepted).
- Images: `alt`, explicit width and height, `srcset`/WebP, the hero with `fetchpriority="high"`, nothing else eager.
- Core Web Vitals in the lab: LCP < 2.5 s, CLS < 0.1, INP < 200 ms on a mid phone (Lighthouse mobile).
- Internal links: every public page reachable from the header or footer in both languages; no broken links.
- Open Graph and Twitter card: title, description, url, type, locale, and the share picture `public/og-<locale>.jpg`
  (1200 x 630, `shareImage()`), with alt text. A new picture follows the logo kit (`brand/logo/README.md`): official
  file, clear space, never the colour logo on a busy photo, no health claim beside it.
- `/` redirects with 307 (never stored) to the language the visitor chose with the switch, else `/he` from Israel
  (`CF-IPCountry: IL`) and `/en` elsewhere (PM-928); `/en` and `/he` pages are never redirected; keep x-default on `/en`.

## GEO / AEO checklist (AI answer engines)

- Facts an assistant needs are in the server HTML (no client-only text): what Stedio is, who it is for, what it works
  with, what it does not do (no dosing), languages, children with a parent, how to join.
- Questions people ask are answered in one or two plain sentences under a question heading (home FAQ, landing FAQs),
  and the same Q&A is in `FAQPage` JSON-LD.
- One entity everywhere: `Organization` (`Stedio`, legal name `Stedio Ltd`, `https://stedio.io`, logo, contact email)
  on the home page; `sameAs` only for profiles that really exist.
- `/llms.txt` (`src/app/llms.txt/route.ts`) lists the public pages and the home FAQ from visible strings only.
- AI crawlers are not blocked: robots.txt allows all; at launch also check Cloudflare (Security > Bots, "Block AI
  bots" and managed robots.txt off) so GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot and Google-Extended get 200.
- Content says things specifically and consistently (device names, languages, "read-only") so engines can quote it.

## Launch day (done 13 Dec 2026, PM-910; kept as the record)

1. Remove the site-wide `X-Robots-Tag` in `next.config.ts` (keep the `NEVER_INDEXED_SOURCES` headers) and the layout's
   `robots: noindex`; set landing pages `indexable: true` (`src/landing/pages.ts`). The demo keeps its own noindex
   for good (approved people only). Update `test/` to assert the new state and that /get, /install and the demo stay
   noindex.
2. Make sure Apple Health / Health Connect icons are the official files before indexing (brand rules).
3. Deploy web (`scripts/gcp/stedio-gcp`), then check live: a public page has no noindex header or meta, `/get` and
   `/install` still do, `/sitemap.xml` lists the 7 pages x 2 languages (home, works-with, for-clinics, privacy, terms,
   cookies, accessibility).
4. Follow `docs/seo/search-console.md` if present: submit the sitemap in Google Search Console (property
   `sc-domain:stedio.io`), import into Bing Webmaster Tools, and request indexing of `/en` and `/he`.
5. Re-check Cloudflare bot settings and that `www` redirects to the apex.
