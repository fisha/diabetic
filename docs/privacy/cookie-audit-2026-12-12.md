# Cookie and tracker audit: stedio.io and consent-kit (PM-901)

12 Dec 2026. Skill: `cookie-tracker-audit` (GDPRGard, vendored into fisha/diabetic `.claude/skills`). Working draft, not legal advice.

## What was tested

- Live stedio.io in a real browser (a profile that had already accepted all): loaded hosts, cookies, local and session storage, dataLayer.
- Cloudflare zone settings for stedio.io (read only).
- A local build of the website with a clean profile, opt-in country (DE), English and Hebrew: what loads before any choice, the banner buttons, the Cookie settings dialog, axe.
- consent-kit rules (`resolveConsent`, withdrawal helpers) and the website's config, Google Analytics and help-widget code.
- Not tested live: a clean profile on stedio.io itself (that would mean clearing Guy's own consent cookie), and a US visit on the live site.

## Findings

| Item | Category | Before consent | Issue | Fix |
|---|---|---|---|---|
| Cloudflare Web Analytics (`static.cloudflareinsights.com/beacon.min.js`) | Analytics | Y, every page and country | Auto-install is on for the stedio.io zone, so Cloudflare injects it into every page, including /app, the dashboard, the clinic portal, /get and /install. Not in Cookie settings or the cookie policy. Cookieless, but EDPB guidance puts a tracking script within ePrivacy Art. 5(3). | Turn auto-install off for stedio.io (Guy's OK; leave mixmasterpro.io). |
| Google Analytics in the US | Analytics | Y (US only) | Notice model: analytics is on before any choice, so gtag.js and `_ga` load on the first page. Washington's MHMDA wants consent first on a health site (PM-877). | Make analytics opt-in everywhere (`optInOnly`), then the cookie policy text in the next batched version (Guy's OK). |
| Atlassian help widget keys (`ajs_anonymous_id`, `awc.session.*`) | Functional | N (signed-in pages, after consent) | Its frame is same-origin, so the keys live on stedio.io. Not listed, and not deleted when Functional is turned off. | Fixed: web PR #213. Cookie policy wording in the next policy version. |
| Server page count without consent | Analytics | n/a (no browser storage) | Page path, title and referrer host go to Google with a random per-view id, no IP. Probably not personal data; name it in the MHMDA review. | Lawyer, PM-877. |
| Accept all grants Google `ad_storage` / `ad_user_data` / `ad_personalization` | Marketing | N | Nothing uses marketing and GA ads signals are off, so no effect today. | None now. |

## Passes

- Opt-in regions (Israel, EU, UK, unknown country): before a choice only `NEXT_LOCALE` is set and no third-party host is requested (local test). Google Analytics and the help widget wait for consent.
- Reject all sits next to Accept all with the same weight; Choose opens per-category switches; no pre-ticked optional boxes; no cookie wall.
- Cookie settings in every footer and on /cookies; withdrawal deletes the category's cookies and reloads the page.
- GPC: the site does not measure at all; in the US it also keeps analytics and marketing off.
- Marketing is opt-in in every country.
- Consent cookie 12 months, `_ga` 1 year (under 13 months); re-asked on a new policy version.
- Consent log: random id, choice, version, country, model, GPC, short browser description; no IP, no account; 2 years.
- Web fonts are self-hosted; the demo frame is same-origin.
- Accessibility: banner is a labelled region that never traps focus; preferences are a native modal dialog with role="switch" toggles; axe on the dialog (en light, he dark): 0 violations.

## Waiting for Guy

1. Turn off Cloudflare Web Analytics auto-install for stedio.io.
2. Analytics opt-in for US visitors too.
