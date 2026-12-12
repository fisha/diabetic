---
name: cookie-tracker-audit
description: Audit a website's cookies, trackers and third-party scripts for GDPR/ePrivacy compliance. Use when the user gives a URL or site source and asks about cookies, consent banners, analytics, pixels or tracking.
---

# Cookie and tracker audit

1. **Collect evidence.** For a URL, load it with a browser tool if available (or fetch the HTML) and list: cookies set, localStorage keys, third-party domains, scripts, iframes, pixels, fonts and embeds. For local source, grep for `gtag`, `analytics`, `fbq`, `pixel`, `hotjar`, `clarity`, `<script src=`, `<iframe`, `document.cookie`, `localStorage`. Record what loads **before** any consent interaction separately from what loads after.
2. **Classify** each item: strictly necessary / preferences / statistics / marketing, with vendor and country of processing (flag non-EEA transfers).
3. **Check compliance** (ePrivacy Art. 5(3), GDPR Arts. 6-7, EDPB/CNIL guidance):
   - Non-essential items must not fire before opt-in.
   - Banner offers Reject as easily as Accept; no pre-ticked boxes; no cookie walls.
   - Granular choices per purpose; consent can be withdrawn as easily as given.
   - Cookie policy lists each cookie, purpose, duration and vendor.
   - Third-party embeds (YouTube, Maps, fonts) loaded without consent.
   - Consent records kept; retention of cookies reasonable (typically <= 13 months).
4. **Report** a table: item, category, fires pre-consent (Y/N), issue, fix. Then a prioritised fix list (High/Medium/Low).

State limits: a static check cannot prove behaviour after consent choices; say what was and was not tested. Working draft, not legal advice.

## Edge cases
- Local source with no consent logic (or a banner whose buttons have no handlers): treat everything non-essential as firing pre-consent and say so.
- Include non-item rows (banner, missing cookie policy) with "n/a" in the pre-consent column; mark uncertain results "Y (probable)" and explain (e.g. broken or stubbed snippets).
- Country of processing: from source alone, state the vendor's known entity and mark transfers "likely US" rather than asserting; unknown items are "Unclassified".

## Stedio notes (local addition, not upstream)

Vendored from github.com/zsrrica-pixel/gdpr-compliance-plugin (GDPRGard, MIT). The project rules in `CLAUDE.md` and
`privacy-compliance` win over this skill. Upstream is EU-only; for Stedio also check:

- **Where to look.** The website is `apps/web` (fisha/diabetic-web): consent config `src/lib/consent.ts`, the
  services and cookie table shown in Cookie settings `src/lib/consentServices.ts`, the cookie policy
  `src/legal/texts/cookies.*.ts`, Google Analytics `src/components/SiteAnalytics.tsx`, the help button
  `src/components/HelpWidget.tsx`. The consent manager is the shared repo fisha/consent-kit (also used by MixMaster:
  never change MixMaster's own repo).
- **Things the code does not show.** Cloudflare can inject scripts into every page from the dashboard (Web Analytics
  / RUM auto-install, Zaraz). Check the live page's loaded hosts, not only the source; the Cloudflare connector can
  read the zone's settings (read only; changing them needs Guy's OK).
- **Same-origin frames.** A widget that writes an `about:blank` iframe (Atlassian's JSM widget does) stores its
  cookies and local storage on stedio.io itself. Those keys belong in the category's `cookies` / `storagePrefixes`
  so a withdrawal clears them, and in the cookie table.
- **Regions.** US: notice with opt-out, Global Privacy Control honoured; everyone else and an unknown country:
  opt-in. Health site: Washington's My Health My Data Act (and CCPA sensitive data) need consent before analytics or
  marketing that can reveal health interest (PM-877); marketing is opt-in everywhere.
- **Pre-consent test.** Use a clean browser profile (no `stedio_consent` cookie), once with an opt-in country and once
  with the US (`NEXT_PUBLIC_CONSENT_TEST_COUNTRY` in a local build), with and without GPC. Never clear the consent
  cookie in a person's own browser.
- **Consent log.** Each saved choice is posted to the API (`POST /consent/cookies`): random id, choice, policy
  version, country, model, GPC; no IP, no account; kept 2 years.
- **Output.** Findings go to the thread and Jira (PM, label `privacy`); cookie policy or privacy policy text changes
  go into the next batched policy version, never shipped alone. Banner look and copy need Guy's OK.
