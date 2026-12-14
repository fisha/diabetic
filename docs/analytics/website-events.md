# Website events (PM-927)

Guy, 14 Dec 2026: every button and link on stedio.io is measured, and the flow from the site to sign-up can be seen.
Code: `apps/web/src/lib/siteEvents.ts` (rules and allowlist), `src/lib/siteTrack.ts`, `src/components/SiteEvents.tsx`,
the sign-up steps in `src/components/auth/SignUpPage.tsx`; API relay to Mixpanel `services/api/steady_api/site_events.py`.

## When anything is sent

- Only with "Analytics" cookie consent (opt-in in every country), never with Global Privacy Control.
- Only stedio.io's public pages and the sign-up page on app.stedio.io. Never /app, dashboard, admin, clinic, sign-in,
  parent consent, /get or /install.
- Google Analytics: from cookie policy `2026-12-17T23:00:00Z` (`EVENTS_COOKIES`). The cookie policy is website-only, so
  no app re-accept.
- Mixpanel: OFF until the privacy version that names Mixpanel on the website (`MIXPANEL_POLICY` in the web,
  `site_events.POLICY` in the API, both placeholders `9999-…`). Lines queued in project memory
  `stedio-pending-policy-lines`.

## Events

| Event (GA) | Mixpanel name | When | Props |
|---|---|---|---|
| `page_view` | Site Page Viewed | each page (GA's own from SiteAnalytics) | |
| `cta_click` | Site CTA Clicked | a button-styled link (`.btn`, `.s-btn`) or `data-track="<id>"` | `cta`, `target`, `place` |
| `nav_click` | Site Nav Clicked | a link in the header or its menu | `target`, `place` |
| `link_click` | Site Link Clicked | any other link; other sites have `place` ending `.out` | `target`, `place` |
| `lang_switch` | Site Language Switched | the language links | `to`, `place` |
| `faq_open` | Site FAQ Opened | a question opened | `q` (its number), `place` |
| `section_view` | Site Section Viewed | a page section 40% on screen, once per page view | `section` |
| `signup_view` | Sign-up Viewed | sign-up page shown | |
| `signup_phone` | Sign-up Phone Chosen | iPhone / Android picked | `phone` |
| `signup_who` | Sign-up Audience Chosen | for myself / clinic picked | `who` |
| `signup_method` | Sign-up Method Chosen | Google / Apple / email pressed | `method` |
| `signup_done` | Sign-up Completed | account made (joins the waiting list); Google/Apple also when it was an existing account | `method` |
| `signup_failed` | Sign-up Failed | the attempt failed | `method`, `reason` (failure kind or `http-<status>`) |

Every event also carries `page` (no locale, query or fragment), `locale`, `device` (phone/tablet/desktop),
`landing_page`, `first_source` (utm_source, else referring host, else `direct`), `first_medium`, `first_campaign`.
`target` is a page path, `#section`, `/page#section`, `mailto`, or another site's host. `place` is the nearest
`data-track-place`, else header / menu / footer, else the section name. A new button needs no code; give it
`data-track="<id>"` only for a nicer name.

## Seeing the flows in Google Analytics (property 566008142)

One-time setup in GA (Admin > Custom definitions > Create custom dimension, scope Event), so the props can be used in
reports and explorations: `cta`, `target`, `place`, `section`, `page`, `landing_page`, `first_source`, `method`, `who`,
`phone`, `reason`. Then:

- Explore > Funnel exploration: steps `page_view` > `cta_click` (cta = /signup) > `signup_view` > `signup_who` >
  `signup_method` > `signup_done`; breakdown `landing_page` or `first_source`.
- Explore > Path exploration: start from `session_start` or `page_view`, node type "Event name" (or page title).
- Reports > Engagement > Events: counts per event; click an event for its parameters.
