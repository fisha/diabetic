# Legal pages: open items

The privacy policy, terms of use and accessibility statement (G-71, 14 Nov 2026) are on the website at `/privacy`,
`/terms` and `/accessibility` (texts in English and Hebrew; the website is in English and Hebrew since 26 Nov 2026, PM-553, and Arabic and Russian were
removed on 17 Nov 2026, PM-194). Their texts are in `apps/web/src/legal/texts`. Every detail that is
not known from the code or a decision of Guy is a highlighted placeholder `⟦…⟧` on the page. Fill these in every
language file (the test `apps/web/test/legal.test.ts` checks that both have the same number of placeholders), then
have a privacy lawyer review the whole text. None of this is legal advice.

## Filled in

- 29 Nov 2026 (Guy, PM-675): privacy `2026-11-29T20:00:00Z` adds the country the account was made from (Cloudflare,
  from the connection at sign-up or an older account's next sign-in, else the phone's region setting), the country
  only and never the IP address, shown only to admins, in the export, deleted with the account.
- 29 Nov 2026 (Guy, PM-670): privacy `2026-11-29T18:00:00Z` adds whether the person joins for themself or family or for
  a clinic or care team (sign-up), a "just me" demo request without an organization, and that the demo link is no longer
  kept in browser storage (cookie policy wording too).
- 29 Nov 2026 (Guy, PM-666): privacy `2026-11-29T14:00:00Z` adds which phone the person uses (iPhone or Android), asked
  on the website sign-up while joining the waiting list, kept with the account, in the export, deleted with it.
- 28 Nov 2026 (Guy, PM-654): privacy `2026-11-28T15:00:00Z` adds that Stedio may look back at the glucose after a
  photographed meal, with logged insulin and the carb ratio and correction factor, as a weak signal for portion sizes
  (never shown, never an insulin amount). Lawyer review PM-655 (`needs-lawyer`).

- 23 Nov 2026 (Guy, PM-456): the company is **Stedio Ltd, Tel Aviv, Israel** (was Ming GF Ltd from 15 Nov; privacy and
  terms `2026-11-23T20:00:00Z`; lawyer to confirm the registered name and number). It is the controller (privacy), the provider
  and owner (terms), the operator (accessibility statement) and the footer line. No company number is shown (not
  needed for GDPR; add it if the lawyer wants it).
- 18 Nov 2026 (Guy, PM-229): the privacy contact is **guy@mi-ng.com** (privacy policy "Who we are" and "Contact", en
  and he; privacy version `2026-11-18T12:45:00Z`). The data protection officer and EU representative lines were removed
  for the closed Israeli testing stage; whether either is needed before a wider launch is with the lawyer (PM-230,
  `needs-lawyer`).
- 18 Nov 2026 (Guy, PM-234: "אני לא רוצה placeholders"): no `⟦…⟧` is left on any page. Support email and
  accessibility contact guy@mi-ng.com (reply within 5 business days); hosting Fly.io, Frankfurt, Germany (EU), backups
  in region; the old Mac-server text and the ngrok line removed; no email provider line (none is configured,
  `integration-status.md` "Transactional email"); OpenAI may keep API requests up to 30 days for abuse detection;
  backups up to 30 days (Fly snapshots 30 days, nightly dumps 14 days), server logs up to 30 days; unapproved
  waiting-list requests until the end of testing; minimum age 18 (matches the app's adult-only onboarding,
  `onb.mi_b`); billing terms to be added before billing opens. (Hosting and backups changed on 9 Dec 2026, see below.) Versions: privacy `2026-11-18T13:15:00Z`, terms
  `2026-11-18`, accessibility `2026-11-18`. Lawyer points are in PM-230.
- Governing law set to the laws of the State of Israel and the competent courts in Tel Aviv, following the company's
  seat. Change it in the four `terms.*.ts` files if the lawyer advises otherwise.

## Guy to provide

Nothing. On 18 Nov 2026 Guy asked for no placeholders on the pages (PM-234); every `⟦…⟧` was filled with the values
below, which Guy and the lawyer can still change.

## To decide or confirm before production

| Item | Pages | Notes |
|---|---|---|
| Data protection officer and EU representative (GDPR Article 27) before a wider launch | privacy | Lawyer (PM-230). Removed from the page for the closed Israeli testing stage |
| Delete unapproved waiting-list requests when testing ends, as the policy now says | privacy | PM-234 follow-up; the API keeps them with no limit today |
| Data processing agreement with OpenAI; the policy says it may keep requests up to 30 days for abuse detection | privacy | The API sends `store=false`; lower it if zero data retention is agreed |
| Transfer mechanism per processor (SCCs or Data Privacy Framework) | privacy | OpenAI, Google Cloud (hosting since 9 Dec 2026, us-east1; Cloud Data Processing Addendum accepted, HIPAA BAA not signed, PM-791), Fly.io (previous host, frozen rollback copy until deleted), Expo, Apple, Google (PM-230); Cloudflare R2 for meal photos (PM-671): bucket location hint Eastern Europe, default jurisdiction (not the EU jurisdiction, which would need a new bucket) |
| Accessibility coordinator's name and phone (the page gives email only) | accessibility | Lawyer (PM-230): Israeli accessibility regulations may require them |
| Under 18 with a parent following (PM-248, 18 Nov 2026): the parent's in-app confirmation as parental consent, one parent or both, a lower age limit, self-declared age, minors and the external AI engine, turning 18, the parent's delete right, the contracting party | privacy, terms | Lawyer (PM-249, `needs-lawyer`). Built defaults: any age under 18 with one confirmed parent (18+), no profile, device or AI before that, minors never train models |
| Parental permissions (PM-386, 21 Nov 2026): a parent can turn off meal photo reading, WhatsApp, lab reading and weather for a minor, pick quiet hours' times, and require their OK before a new follower sees the minor's data; whether a teen's privacy rights limit what a parent may control (for example approving who the teen shares with) | privacy | Lawyer (PM-386, `needs-lawyer`). Built defaults: everything on until a parent turns it off, the minor sees every change and who made it, the parent never sees conversations or changes treatment settings, followers approval only for new followers |
| Sharing with a trusted person (DAP-19): consent text, the viewer's chat about shared data, and older shares without a consent record | privacy, terms | Lawyer (PM-127); texts in `packages/i18n` `shr.consent_*` and privacy "Sharing" |
| Atlassian (Jira) as a processor for support issues (PM-447, privacy version `2026-11-23T18:00:00Z`): Atlassian's DPA and transfer mechanism; Jira gets only text an admin writes, the request number and topic | privacy | Lawyer (PM-230). Admins also read support messages, which may hold health details the person chose to write: covered by the testing-stage admin access, need-to-know access before production |
| Atlassian Jira Service Management as the support desk (PM-466, privacy version `2026-11-24T00:30:00Z`): every app support request is created in JSM project SUP for the person as a JSM customer (email, display name = email local part, subject, topic, urgency, the person's own words, app platform and version); Atlassian emails the person and shows the request in its portal. Confirm Atlassian's DPA, transfer mechanism (Australia; US/EU hosting) and that the data residency is set; portal-only Atlassian customer accounts are Atlassian's: deleting the account removes the person's requests and their customer entry in the service desk, but the portal account itself needs an Atlassian admin request; minors (with a confirmed parent) get an Atlassian customer account too | privacy | Lawyer (PM-466, needs-lawyer). Before production: agents' need-to-know access in Jira (3 agents on the Free plan) |
| Website help widget from Jira Service Management (PM-475, privacy version `2026-11-24T09:00:00Z`): the English marketing pages load Atlassian's widget script (jsd-widget.atlassian.com) for every visitor, so Atlassian sees the visitor's IP address; searches and requests typed into it go to the support desk. The portal is open (anyone with an email can raise a request; Guy, 24 Nov 2026). Confirm whether the widget sets cookies or local storage that need a consent notice, and that an open portal fits the DPA | privacy | Lawyer (PM-466/PM-475, needs-lawyer) |
| Website cookie consent (PM-582, consent-kit; privacy version `2026-11-26T23:00:00Z`, cookie policy `/cookies` `2026-11-26`): US visitors get a notice with analytics and the help widget on and a one-click opt-out (GPC honoured); everyone else and unknown country opt in. GA counts page views without cookies before any choice; GA cookies (_ga, 1 year) only with consent; the help widget only with consent. Consent log in the API: random id, choices, country, model, GPC, user agent cut to 300 characters, no IP, deleted after 2 years. Confirm US opt-out is enough for a diabetes site (MHMDA, CCPA sensitive data), cookieless pings before consent under ePrivacy/Amendment 13, and the log retention | privacy | Lawyer (PM-583, needs-lawyer) |
| Cancellation and refund terms under consumer protection law | terms | When billing opens; the terms say they will be added first |
| Liability wording | terms | Lawyer (PM-230); the page marker was removed on Guy's request |
| Waiver of claims and limitation of liability (PM-672, terms and privacy `2026-11-29T18:00:00Z`): new terms section "Your acknowledgement and waiver of claims" (not a medical device, relies on device makers' and operators' data, rely only on the care team, release of all claims, medical, technological or other, "to the maximum extent permitted by law", carve-out for liability that cannot be waived, survives deletion), stronger "Disclaimers and limitation of liability" (as-is, no warranties, cap: greater of 12 months' fees and USD 50), severability and whole agreement. Acceptance proof: each consent record keeps where and from which client (user agent, no IP); after account deletion a copy of the records only (email as SHA-256 hash) is kept 7 years. Confirm enforceability (US state consumer law, gross negligence, personal injury; Israel Standard Contracts Law presumption against exemption clauses; EU unfair terms), the cap, clickwrap sufficiency of the re-accept screen, the 7-year proof retention and its basis (GDPR Art. 17(3)(e)), and whether to add an indemnity | terms, privacy | Lawyer (PM-673, needs-lawyer) |
| General 15 g / 15 minutes low rule in companion replies, given as general information with the person's own care plan first, plus an emergency call button (Guy, 17 Nov 2026) | none (product behaviour) | Lawyer and clinical advisor (PM-206): is it general information or treatment guidance? If it is guidance, remove it or replace it with a fixed text a clinician approved (G-05). |
| Consent to the external AI engine (PM-149) required for using Stedio, withdrawn only by deleting the account; whether an optional version (journal without the companion) is needed for consent to count as freely given | privacy | Lawyer (PM-99); texts `onb.c3`, `onb.c3b`, `ai.*`, `set.pv_ai*`; privacy policy "Who we share it with" names OpenAI |

## Queued for the next legal version
- **(In privacy 2026-12-07T19:00:00Z, web #172, API #393.) Omnipod 5 through Glooko (PM-787, Guy 7 Dec 2026: "turn it
  on", testers only).** `STEADY_GLOOKO_ENABLED='true'` in `deploy/fly/api/fly.toml` with the same deploy. Three places, en and he (`apps/web/src/legal/texts/privacy.*.ts`):
  - Line 49 (connections), en: "...from Medtronic CareLink, Dexcom, FreeStyle Libre (LibreLinkUp), Tandem or Glooko
    (for Omnipod 5)." he: "...מ־Medtronic CareLink, Dexcom, FreeStyle Libre (LibreLinkUp), Tandem או Glooko (עבור
    Omnipod 5)."
  - Line 81 (sources), en: "(Medtronic, Dexcom, Abbott, Tandem) and Glooko, when you connect them yourself." he:
    "(Medtronic, Dexcom, Abbott, Tandem) ומ־Glooko, כשמחברים אותם בעצמך."
  - Line 168 (devices), en: add after the existing sentence: "For Omnipod 5 we read your data from your own Glooko
    account in the same way, the way Glooko's website shows it to you. Glooko does not offer or approve this connection,
    so it can stop working at any time; we only read and never send anything to Glooko or your pod." he: "עבור Omnipod
    5 אנחנו קוראים את הנתונים מחשבון ה־Glooko שלך באותה דרך, כפי שאתר Glooko מציג לך אותם. Glooko לא מציעה ולא
    מאשרת את החיבור הזה, ולכן הוא יכול להפסיק לעבוד בכל עת; אנחנו רק קוראים ולעולם לא שולחים דבר ל־Glooko או לפוד."
  - For the lawyer (PM-787): reading through an unofficial path against Glooko's terms, on the person's own account.
- **In privacy 2026-12-01 (web #170, with PM-737) (PM-722, Guy 30 Nov 2026): what people asked the mentor for that it can't do yet.** Was not in any version
  before. Until it is released, the API keeps these asks as unlinked counts only; after the deploy set
  `STEADY_UNSUPPORTED_FOLLOW_UP=true` on stedio-api so asks are linked (memory on) and the one message goes when built.
  - en, under "How the AI uses your data", after the paragraph that ends "...questions it could not answer yet...":
    "When the mentor tells you it cannot do something you asked for yet (for example a kind of chart), it keeps a short
    note of what was missing, in general words without your details (for example "heart rate on a chart"), with the
    kind of request, whether you were writing, speaking or on WhatsApp, and when. Our team sees these notes only grouped
    and counted, never with your name, your account or your own words, to decide what to build next. When memory is on,
    the note is linked to your account so that, if we build it, the mentor tells you once and offers to do it; the link
    is removed 48 hours after that message, when we decide not to build it, after a year at most, or when you turn
    memory or the AI features off. Without memory, the note is kept with no link to you. Notes linked to you are
    included in your data export and deleted with your account."
  - he: "כשהמנטור אומר לך שמשהו שביקשת עדיין לא אפשרי (למשל סוג מסוים של גרף), הוא שומר הערה קצרה על מה שחסר, במילים
    כלליות ובלי פרטים שלך (למשל "דופק בגרף"), יחד עם סוג הבקשה, האם כתבת, דיברת או היית בוואטסאפ, ומתי. הצוות שלנו
    רואה את ההערות האלה רק מקובצות וספורות, אף פעם לא עם השם שלך, החשבון שלך או המילים שלך, כדי להחליט מה לבנות בהמשך.
    כשהזיכרון פועל, ההערה מקושרת לחשבון שלך כדי שאם נבנה את זה, המנטור יספר לך פעם אחת ויציע לעשות את זה; הקישור נמחק
    48 שעות אחרי ההודעה הזו, כשאנחנו מחליטים לא לבנות את זה, לכל היותר אחרי שנה, או כשמכבים את הזיכרון או את תכונות
    ה־AI. בלי זיכרון, ההערה נשמרת בלי שום קישור אלייך. הערות שמקושרות אלייך כלולות בייצוא המידע שלך ונמחקות יחד עם
    החשבון."
  - Retention list, en: "What you asked for that the mentor could not do yet: linked to your account until 48 hours
    after we tell you it is built, until we decide not to build it, or a year at most; after that only as a count with
    no link to you." he: "מה שביקשת מהמנטור ועדיין לא היה אפשרי: מקושר לחשבון שלך עד 48 שעות אחרי שנספר לך שזה נבנה,
    עד שנחליט לא לבנות את זה, או לכל היותר שנה; אחר כך רק כספירה בלי קישור אלייך."
  - For the lawyer (PM-722 at-risk item): unlinked counts kept indefinitely (de-identified product analytics), and
    whether asks from under-18s may be linked for the follow-up.
- (In privacy 2026-12-01, web #170, PM-737, Guy chose sound for person and parent, lawyer PM-738.) A confirmed parent's low notice
  (with sound, on by default) about the child they follow: parent section, before "The parent cannot change treatment settings".
  For the lawyer: a glucose-derived notice to a follower is new (regulatory exception, needs-lawyer task on approval).
- (Done in privacy 2026-11-30T12:00:00Z, web #164, PM-718, Guy approved 29 Nov 2026.) Mentor charts and reports: in the Meta
  processor entry, after "the mentor's replies, which may include health information such as glucose, meals and
  medication", add "including charts and reports you ask for" (Hebrew: "כולל גרפים ודוחות שביקשת"). Already covered in
  substance (they are replies, uploaded to Meta as media and kept by Meta up to 30 days like any message); this makes it
  explicit. The chart values are kept with the reply in the conversation and deleted with it; the PDF and image are
  made on request and not stored by us.
- (Done 20 Nov 2026, privacy version `2026-11-20`, PM-270.) WhatsApp companion channel (PM-269): Meta (WhatsApp Cloud
  API, Meta Platforms Ireland / Meta Platforms Inc.) is now in the privacy policy, English and Hebrew: data collected,
  legal basis (its own optional consent), processor entry with no end-to-end encryption and Meta's up-to-30-day
  retention, transfers, and retention on our side. Guy opened WhatsApp to every account the age rules allow (the
  allowlist is gone). Still for the lawyer (PM-270, `needs-lawyer`): Meta's WhatsApp Business data processing terms as
  the DPA, the transfer mechanism (DPF / SCCs), and confirm Meta's 30-day Cloud API retention wording. The separate
  `whatsapp` consent (strings `wa.body`, `wa.agree`, version `2026-11-19` in `steady_api/whatsapp/links.py`) is recorded
  before linking.

**In privacy `2026-11-26T22:00:00Z` (merged 26 Nov, API #279, web #104) (PM-577, Guy 26 Nov 2026):** Google LLC (United States) named as the
Google Analytics processor: the app's opt-in usage events (same choice and allowlist as Mixpanel) sent on by our API
without IP, account or Mixpanel id, under a separate random id, country only; website page views on stedio.io's public
pages without cookies (Consent Mode, analytics storage denied; no cookie notice by Guy's decision 26 Nov until a consent
service is added; Global Privacy Control not measured); a bare count of sign-ins to the personal area and the clinic
portal with no id. Google signals, ads personalization, granular location/device data and data sharing off; retention
14 months. Texts in `/mnt/project-files/google-analytics/privacy-lines.md`, folded into the clinic thread's version.
Lawyer review in PM-578 (`needs-lawyer`): accepting Google's data processing terms as the DPA and the transfer basis;
whether cookieless page measurement without a notice is acceptable under GDPR/ePrivacy, Amendment 13, CCPA/CPRA and MHMDA until the consent service; whether
sign-in counts need consent; the 14-month retention. Since 26 Nov (API #280) the website's page views go to Google from our server (no browser tag): page address, title and the referring site's host, under a random id per page view; the privacy policy (version `2026-11-26T23:00:00Z`, en/he) and the cookie policy spell out the referring site's address.

**Released 24 Nov 2026 as privacy `2026-11-24T00:00:00Z` (PM-464):** Mixpanel, Inc. (United States, US data
residency) named as the product analytics processor, opt-in only (off unless turned on in onboarding, on the re-accept
screen or in Settings > Privacy; never under 18 or while viewing). What is collected (usage events: screen, feature,
entry kind without values, call length in ranges, settings switched, app version, platform, language, app modes), a
random device id not linked to the account, no IP geolocation (`ip=0`), retention "up to 2 years", the US transfer
sentence, and the web app's browser storage of the choice. The "no third-party analytics" sentence is replaced. Lawyer
review in PM-464 (`needs-lawyer`): the Mixpanel DPA and transfer basis (DPF or SCCs); whether opt-in usage analytics
in a health app is "consumer health data" under Washington's MHMDA and needs its own consent wording; whether the
policy may say the events cannot be found by request (random id), or Stedio should offer a delete-my-analytics path.
Open: the 2-year retention must be set in the Mixpanel project (Guy), or the text changed.

**Privacy `2026-11-24T02:00:00Z` (PM-473):** masked screen recordings (Mixpanel session replay) under the same
analytics choice, asked again for earlier yeses; all text, typing, pictures, web pages, maps and charts covered on the
phone; never under 18 or while viewing; kept up to 30 days. For the lawyer (PM-467): whether masked recordings of a
health app are consumer health data under MHMDA, and the consent wording. Open: confirm the 30-day replay retention in
the Mixpanel project.

**Released 23 Nov 2026 as privacy `2026-11-23T23:00:00Z` (PM-461):** Resend (United States) named as the email
processor (verification and reset codes, approvals, support notices, and the parent alert with the child's words,
PM-453), and added to the US transfer sentence. Lawyer review in PM-454: the Resend DPA, the transfer basis (DPF
certification or SCCs), and whether a parent alert with a minor's words over a US email processor needs more.

**Released 18 Nov 2026 as privacy `2026-11-18T14:00:00Z` (PM-233):** demo request data under "What we collect", demo
retention under "How long we keep data", and the stored demo link under "Cookies and storage", in English and Hebrew.
Lawyer review: PM-235. Still open from before: approval and verification emails go out over SMTP, and the policy names
no email provider (closed 23 Nov 2026, see the Resend entry above).


**Released 17 Nov 2026 as privacy `2026-11-17T21:30:00Z` (PM-208, Guy: "אתה יכול להוציא גרסה משפטית חדשה").** Both
lines below are in the policy in English and Hebrew (plus a retention line for the verdicts), `quality.POLICY` names that
version, and `STEADY_QUALITY_SAMPLE_SHARE=0.05` is set in `deploy/fly/api/fly.toml`. Nothing is queued now; add new
approved lines here.

- **Quality review of real companion replies (PM-198, PM-202; Guy 17 Nov 2026: "כן, בגרסה המשפטית הבאה").** Under
  "How the AI uses your data":
  - en: "If you turned on the optional consent to improve our models, we may check a small random share of the
    companion's replies to you for safety and quality. An external AI engine reads the reply and the messages just
    before it and records only a verdict (for example, whether the reply stayed within safe, general information).
    The verdict is kept for 90 days and is deleted with the conversation, your account, or when you turn that consent
    off. It is never used to decide anything about you."
  - he: "אם הפעלת את ההסכמה האופציונלית לשיפור המודלים שלנו, אנחנו עשויים לבדוק חלק קטן ואקראי מהתשובות של
    המלווה אלייך, לבטיחות ואיכות. מנוע בינה מלאכותית חיצוני קורא את התשובה ואת ההודעות שלפניה ושומר רק הערכה (למשל,
    אם התשובה נשארה במסגרת מידע כללי ובטוח). ההערכה נשמרת 90 יום ונמחקת עם השיחה, עם החשבון, או כשמכבים את ההסכמה. היא
    אף פעם לא משמשת להחליט משהו לגביך."
  - Then: set `quality.POLICY` in `services/api/steady_api/quality.py` to that legal version (it must be <= the
    released privacy version), and set `STEADY_QUALITY_SAMPLE_SHARE` and `STEADY_QUALITY_JUDGE_MODEL` on Fly.
- **Group priors (PM-199, PM-202), suggested with the same version.** en: "How sure an insight is called may also take
  into account averages from people with a similar setup who turned on the consent to improve our models (groups of
  at least five; no one's own data is shown to anyone else). The numbers you see are always from your own records."
  he: "כמה תובנה נחשבת ודאית עשוי להתחשב גם בממוצעים של אנשים עם הגדרות דומות שהפעילו את ההסכמה לשיפור המודלים
  (קבוצות של חמישה לפחות; אף אחד לא רואה נתונים של מישהו אחר). המספרים שמוצגים לך הם תמיד מהרשומות שלך."

## Facts the texts state, with their source

- Read-only device connections: standing rule (Guy); `services/api/steady_api/carelink.py`, `cgm.py`, `tandem.py`.
- Disconnect forgets the sign-in, optional removal of readings: `routers/carelink.py` `disconnect`.
- Account deletion removes rows (cascade) and files at once, and revokes training data: `routers/account.py`
  `delete_account`, `learning.revoke_training`.
- Training consent separate and off by default: G-61, onboarding consent.
- Explicit, separate consent before anything goes to the external AI engine (PM-149): `steady_api/ai_consent.py` refuses
  every engine route without the latest "ai" consent record (and the shared person's, for a viewer's chat);
  `tests/test_ai_consent.py`.
- Re-acceptance when a document changes (PM-156): `steady_api/legal.py` versions the Terms, the Privacy Policy and the AI
  consent; each acceptance is a `consents` row with the version; the app blocks until the current versions are
  accepted; the "Changes" sections of both texts say so. `tests/test_legal.py`.
- Meal photo retention choices: `routers/settings.py` `photo_retention`. Exports expire after 7 days
  (`EXPORT_DAYS`), invite codes after 7 days (`CODE_DAYS`), refresh tokens after 30 days.
- OpenAI requests with `store=False`: `ai/provider.py`, `ai/food.py`. No voice recordings are written to disk.
- Location rounded to 0.1 degree before Open-Meteo: `environment.py`. USDA gets the search text only (`nutrition.py`), and the barcode number for products Open Food Facts lacks (`barcodes.py`, PM-336; privacy text 2026-11-20). Open Food Facts gets the barcode number only, from the server, with a generic user agent and no account (`barcodes.py`, PM-242); its data is ODbL, so the scan screen credits it.
- Website: sign-in kept in page memory only (`apps/web/src/lib/api.ts`), one cookie `NEXT_LOCALE` (next-intl), no
  analytics, fonts self-hosted.
- Admin read-only access during testing, no change to another person's treatment settings: G-44 and Guy's admin rule.
- Clinical wording (ADA, ketones when high, not a medical device, no doses): Guy's rules; needs the clinical review
  (G-05) like the rest of the copy.
- Conversation embeddings (G-98, PM-196): the person's own messages go to OpenAI's embeddings endpoint (same processor,
  same AI consent, request storage off) for recall in the companion; table `message_embeddings`, deleted with memory
  off, AI off, the message or the account; not exported (derived). Privacy policy sentence pending.
- Lab report reading (PM-213, privacy version `2026-11-17T23:45:00Z`): photos or a PDF of a lab report go to OpenAI
  (same processor, same AI consent, `store=False`) only after the person accepted that privacy version
  (`routers/labs.py` `POLICY`). The document is read in memory and never written to disk, the database or a log; only
  the rows the person checks are saved, as `lab` records (covered by export and deletion). To confirm with the lawyer:
  the photo itself carries the person's name and ID number to the processor (the model is told to leave them out of
  its answer, but it sees them), and whether lab reports need a consent of their own beyond the AI consent.
- Clinic sharing (PM-275, privacy version `2026-11-19T12:00:00Z`): a clinic team sees a person's pre-visit summary only
  after the person accepts in the app (`consent: true`, `consent_version` stored on the link), with the parts they
  chose; view log 12 months; questions until 7 days after the visit (30 without a date); summary wording 1 day; an
  unanswered request ends after 14 days; the clinic never learns whether an email has an account. Clinic team members'
  name, role and licence number are kept for the clinic. To confirm with the lawyer: Stedio's role towards the clinic
  (independent controller sharing at the person's request, or processor for the clinic), whether a data-sharing
  agreement with each clinic is needed, and whether the printed copy in the clinic's file is outside Stedio's
  responsibility once printed.

- Sex (PM-359, privacy text 2026-11-21T17:30:00Z): asked with the date of birth (female, male, prefer not to say),
  stored in the profile answers (exported and deleted with the profile), in the profile change history; the companion's
  context gets only "sex female" or "sex male" (`ai/context.py` `about`), under the existing AI consent. Purpose:
  things that differ by sex, such as the menstrual cycle. Lawyer to confirm the wording with the rest (G-05).

**Privacy `2026-11-26T12:00:00Z` (PM-531):** opt-in usage analytics now let Mixpanel derive approximate country,
region and city from the request IP (IP not kept by Mixpanel, no precise location sent) and carry the operating system
and its version. For the lawyer (PM-467): city-level location in a health app's analytics under MHMDA, consent wording.

**Privacy `2026-11-26T14:00:00Z` (PM-533, needs-lawyer):** a separate opt-in adds the person's email and the name the
mentor calls them by to their Mixpanel usage profile, so usage and masked recordings are linked to an identified person
of a diabetes app (consumer health data under MHMDA; GDPR art. 9; Israeli PPL). Opt-out removes name and email; account
deletion deletes the profile, while earlier events stay under the random id. Lawyer to confirm the consent wording, that
the separate checkbox is a valid MHMDA consent, and that the remaining pseudonymous events may stay for 2 years.

- 9 Dec 2026 (PM-790/PM-796, thread "Update privacy policy for Google Cloud hosting"): production moved from Fly.io
  Frankfurt to Google Cloud us-east1 (South Carolina, United States). Privacy version `2026-12-09T22:00:00Z` (en and
  he): hosting processor Google LLC (Google Cloud, Cloud Data Processing Addendum), data and backups stored in the
  United States; Fly.io listed as the previous host holding a switched-off copy of the data as of 9 Dec, deleted no
  later than 30 days after the move (runbook `deploy/gcp/README.md`, rollback section); backups up to 35 days (Cloud
  SQL 30 daily backups + 7-day PITR, dumps in the backups bucket 35 days); website consent list "Stedio website"
  location Google Cloud us-east1. Open for the lawyer: the GCP HIPAA BAA (skipped for testers by Guy), EU/UK and Israeli
  transfer basis to the US host, and dropping Fly from the policy at the next version after the Fly copy is deleted.

- 10 Dec 2026 (PM-802, lawyer PM-803, thread "Add lifestyle habits to diabetes profile"): privacy version
  `2026-12-10T22:00:00Z` (en and he) adds the optional lifestyle habits in Settings > Diabetes profile > Habits (how
  often the person smokes or vapes, drinks alcohol or uses cannabis, or "prefer not to say"; other habits in their
  words) and the habit moments they mention to the mentor (event_notes, memory on only, 90 days). Owner only: stripped
  from a follower's /profile and their mentor, never to a clinic or an insight reading; in every export
  (lifestyle_habits, what_was_behind_events); deleted with the account, moments also with memory off. Training
  snapshot s3 keeps only the answer ids and a daily count (training consent only). Open for the lawyer: whether this
  sensitive data (cannabis may be illegal in some places) needs its own explicit consent beyond the policy, and whether
  a confirmed parent of a minor must be able to see it.
- 12 Dec 2026 (PM-846, PM-847, Guy): cannabis left the habits (no new answers or habit moments; ones stored before are
  no longer used by the mentor, the learning or the snapshot, still in the export while stored, deleted with the
  account), and each of the person's own habits gets a how-often answer (`habits.otherFreq`, owner only, exported,
  snapshot keeps the frequency ids only). Policy text NOT changed yet (no forced re-accept): it still names cannabis,
  which over-describes. Pending lines for the NEXT privacy version: drop "or use cannabis" / "or cannabis" (en) and
  "משתמשים בקנאביס" / "או השתמשתם בקנאביס" (he), and add "and how often" to "other habits in your own words". Guy decided
  (12 Dec 2026, 10:03Z) to delete the cannabis data already stored: api #430 `steady_api.oneoff.purge_cannabis`, run
  with `scripts/gcp/stedio-gcp purge-cannabis --apply` (profile answer, change history, event notes, snapshot habits;
  free text in conversations and memories untouched).

- 11 Dec 2026 (PM-820, lawyer PM-821, thread "Remove Fly and model names from privacy policy"): privacy version
  `2026-12-11T22:00:00Z` (en and he) removes Fly.io as the previous host (processor line and the frozen-copy paragraph)
  after Guy confirmed its copy was deleted. AI processors stay named by company and purpose only, never by model or
  version (Guy: do not expose internals). Open for the lawyer: whether any note on the former EU hosting is still
  needed, and that company-level naming meets GDPR Art. 13/14, CCPA/MHMDA and App Review 5.1.2(i).
  Then `2026-12-11T23:00:00Z`: one entry per provider by company and purpose (Cloudflare covers network and meal photo
  storage in Europe; Google Cloud "United States" without region; no product names such as R2, WhatsApp Cloud API or
  Jira Service Management). Lawyer to confirm the country-level location is enough.
  Then `2026-12-12T22:00:00Z` (PM-828, PM-834, lawyer PM-830): the weekly summary email (contents, on by default with
  an easy off, lawful basis contract; opens through a 1x1 image and link uses through Stedio's own links, lawful basis
  legitimate interest, kept 12 months, admin-visible, in the export; GA counts with no id, Mixpanel only under an
  opted-in usage id), Resend's purpose list, and the pump's automatic basal under insulin (PM-820). Lawyer to confirm
  default-on and the open image (GDPR/ePrivacy, Israeli law, CAN-SPAM, Israeli Communications Law 30A).
- 11 Dec 2026 (Guy, PM-839, lawyer PM-840): terms `2026-12-12T22:00:00Z` (en and he) add Guy's AI disclaimer as its own
  paragraph in "Your acknowledgement and waiver of claims" ("I understand that Stedio uses artificial intelligence and
  may provide inaccurate or incomplete information..."; English verbatim, Hebrew translation). Same version as the
  privacy policy above, so one re-accept screen. Lawyer to confirm the first-person clickwrap wording, that "verifying
  recommendations ... before making treatment decisions" does not suggest treatment recommendations, and the Hebrew.
- 12 Dec 2026 (Guy, PM-852, lawyer PM-856): privacy `2026-12-13T22:00:00Z` (en and he), minors section: a confirmed
  parent can read the child's lab report into the child's results (both AI consents; the document is not kept; the
  record keeps which parent added it and the child sees "added by a parent"), delete a test date they added, and make
  the child's clinic report (kept 7 days, opened only by that parent), also in Kids mode. Lawyer to confirm parental
  authority for writes into a teen's account, the AI transfer at the parent's request, and whether the teen should be
  told each time.
- 12 Dec 2026 (Guy, PM-859, lawyer PM-860): PENDING for the next combined privacy version (and the next Terms
  version): a confirmed parent can read and accept updated Terms, Privacy Policy and the AI consent on behalf of their
  child under 18 (recorded on the child's account with source "parent", the parent and the app), never turning the AI
  engine on for a child who turned it off. Live since 12 Dec without the line, because privacy 2026-12-14T22:00:00Z was
  already live. Wording drafted: see fisha/diabetic-web commit f9e387d (EN + HE).
- 12 Dec 2026 (Guy, PM-854, lawyer PM-855): privacy `2026-12-14T22:00:00Z` (en and he). Calendar appointments: the
  mentor uses them to prepare for visits, link a lab date with later results and look back at days around appointments;
  with the model-improvement consent only the kind and days between appointments go into the pseudonymised daily
  summary. A clinic sees the person's upcoming appointments (date, time, kind, title) only when the person chose
  "Upcoming medical appointments" in that share and the member's profile allows it (Guy approved the clinic view, card
  17:06Z). The same version drops cannabis from the lifestyle habits line (PM-846). Lawyer to confirm the clinic
  disclosure of appointment titles (other providers' names) and the purpose wording.
