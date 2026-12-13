# Search Console and Bing (stedio.io)

Guy opened the public website to search engines on 13 Dec 2026 (PM-910). These steps need Guy's own accounts; agents
cannot do them.

## Google Search Console

The Domain property `sc-domain:stedio.io` is already verified in Guy's account (DNS).

1. Open https://search.google.com/search-console and pick `stedio.io`.
2. **Sitemaps**: add `https://stedio.io/sitemap.xml` and submit. It lists 9 pages x 2 languages (en, he) with hreflang.
3. **URL inspection**: inspect `https://stedio.io/en`, then **Request indexing**. Repeat for `https://stedio.io/he`,
   `/en/works-with` and `/en/for-clinics`.
4. After a few days, **Pages** should show the public pages as indexed and the private ones (demo, sign-in, `/get`,
   `/install`, `/app`, app.stedio.io) under "Excluded by 'noindex' tag". That is the intended result.

## Bing Webmaster Tools

1. Open https://www.bing.com/webmasters and sign in.
2. Choose **Import from Google Search Console** (fastest; it also verifies the site), or add `https://stedio.io` and
   verify with the DNS record it gives.
3. **Sitemaps**: make sure `https://stedio.io/sitemap.xml` is listed; submit it if not.
4. Optional: **IndexNow** is not set up; Bing finds changes from the sitemap.

## What must never show up

`/get`, `/install`, the demo, sign-in, sign-up, `/app`, the dashboard, the clinic area, the parent consent form and any
host other than `stedio.io` (`app.stedio.io`, Cloud Run, fly.dev) say `noindex, nofollow` in a header and a robots
meta tag (`apps/web/src/seo/private-pages.ts`, `apps/web/src/seo/never-indexed.ts`). If one of them appears as indexed,
use **Removals** in Search Console and check the live header with
`curl -sI https://stedio.io/<path> | grep -i x-robots-tag`.
