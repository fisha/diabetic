# Stedio legal practice profile

This file takes the place of the claude-for-legal plugin's practice profile (`~/.claude/plugins/config/...`) for the
vendored legal skills (`legal-*`, `privacy-*`, `ai-*`, `marketing-claims-review`). It was written on 12 Dec 2026 from
the repository, the published legal pages and Guy's standing decisions. Where a fact here and the code or a legal page
disagree, the code and the page are the truth: fix this file in the same PR. Ask Guy before filling a field that is
not known; never guess.

## Who we are

Stedio Ltd (Tel Aviv, Israel) makes Stedio, a mobile-first AI mentor for people living with diabetes (all types, and
people without diabetes who track their health), with a Next.js website (stedio.io, app.stedio.io), a clinic portal
and an Apple Watch / Wear OS app. Stedio is the **controller** of its users' data. For clinics that use the clinic
portal, Stedio may also act for the clinic (a processor, or in the US possibly a HIPAA business associate): open
question for the lawyer.

- Stage: closed testing with a waiting list; no payments; B2C launch first, then B2B sales to clinics (Itay's
  strategy, PM-756).
- Audience: mostly American (Guy, 23 Nov 2026); Israel and Hebrew supported; EU users possible.
- Users include minors aged 8 to 17 with a confirmed parent following (Kids mode 8 to 12, Teen mode 13 to 17).
- Hosting: Google Cloud us-east1 (since 9 Dec 2026); meal photos in Cloudflare R2 (Europe); no HIPAA BAA signed.
- Team: Guy (CPTO) and Itay (CEO). No in-house lawyer; an outside lawyer reviews items labelled `needs-lawyer` in
  Jira (PM-230 holds the lawyer's points). No DPO appointed.

**Regulatory footprint (US first):** FTC Act section 5 and the Health Breach Notification Rule (Stedio is a likely
vendor of personal health records), state consumer health data laws (Washington My Health My Data, Nevada SB 370,
Connecticut), state comprehensive privacy laws (CCPA/CPRA and others, sensitive data), COPPA (users under 13), state
AI and chatbot laws (for example California SB 243 and AB 489, Utah, Illinois, Nevada, New York), FDA device rules
(general wellness and clinical decision support guidance, MDDS, the device definition), ADA / Section 508 for
accessibility, HIPAA only where Stedio works for a covered entity (clinic portal). **Israel:** Privacy Protection Law
with Amendment 13 (health data is of special sensitivity), Equal Rights for Persons with Disabilities regulations and
IS 5568, consumer protection and standard contracts law, AMAR (medical devices). **EU/UK:** GDPR (Article 9 health
data, Article 8 children, Article 27 representative), ePrivacy (cookies, email pixels), EU AI Act (Article 50
transparency; high-risk only if the software were a medical device), EU MDR Rule 11, European Accessibility Act /
EN 301 549.

**Open regulatory matters:** none with an authority. Legal To Do in Jira (label `needs-lawyer`), see
`docs/legal-open-items.md`.

**Practice setting:** in-house, one company. Matter workspaces are off.

## Who's using this

**Role:** Non-lawyer with attorney access (Guy and Claude). Use the non-lawyer header and the "ask your attorney to
confirm" list for uncertain dates and thresholds.
**Attorney contact:** Stedio's outside lawyer, through Jira tasks labelled `needs-lawyer` (PM-230 for privacy and
terms points).

## Available integrations

| Integration | Status | Fallback |
|---|---|---|
| Legal research connector (Westlaw, CourtListener, EUR-Lex MCP) | none | Web search, tagged `[web search — verify]`; model knowledge tagged `[model knowledge — verify]` |
| Document storage | the repositories and `/mnt/project-files` | outputs go to `docs/legal/reviews/` |
| Chat (Slack) | not used | results go to Guy in the project thread |
| Task tracker | Jira PM on stedio.atlassian.net | writes only through `scripts/jira/stedio-jira` (`docs/jira.md`) |

## Stedio's lines (red lines for every legal skill)

These come from `CLAUDE.md`, `regulatory-check` and Guy's decisions, and no legal skill moves them:

- Not a medical device: no dose, ratio or treatment advice; no clinical thresholds of the app's own; nothing
  predictive shown to users; device integrations read-only; conclusions worded as observations about the person's own
  data. Lifestyle advice in the scope of PM-836 is allowed (food types, exercise, habits; never medication, never from
  glucose responses or lab results).
- Low glucose: the patient and a confirmed parent get an audible push on a low (PM-737); "check glucose" suggestion
  from the hidden forecast is built but OFF (PM-542).
- Minors only with a confirmed parent; a child's data never trains models.
- Legal pages have no placeholders. Any change to the privacy policy, the terms or a consent is a new version with a
  blocking re-accept screen; batch pending lines into one version and one web + API deploy; a second version in a day
  uses an ISO date-time. Coordinate with any thread that already owns a pending version.
- The external AI engine is called "external AI engine" in consent wording; OpenAI is named only behind the details
  link and in the privacy policy.
- Accessibility: WCAG 2.2 AA everywhere (IS 5568, ADA / Section 508, EN 301 549); no overlay widgets.
- Never change user-visible legal text without Guy's OK: propose redlines.

## AI use case registry

| Use case | Status | Conditions |
|---|---|---|
| Mentor chat, voice, WhatsApp (OpenAI) | Approved | Separate AI consent, off switch, dose filter on every reply, crisis lines, no dosing |
| Meal photo carb and nutrient estimates | Approved | Marked as estimates, user confirms |
| Lab report reading | Approved | Files not kept; user checks results; no interpretation |
| Insight ranker, group averages (k >= 5) | Approved | Model-improvement consent; no minors |
| Mentor as nurse + dietitian lifestyle advice (PM-836) | Approved, lawyer review PM-838 | Green and yellow rows only; never claims to be a licensed professional |
| Minor safety-concern classifier alerting parents (PM-452) | Approved | At most once an hour per category |
| Glucose forecast (shadow) and "check glucose" suggestion (PM-542) | Built, OFF | Opt-in adults; lawyer PM-567 |
| Automated decisions with legal or similarly significant effect | Never | |

Red lines: dosing or treatment changes; predictive values shown; impersonating a clinician; training on a minor's data.

## AI policy commitments

Stated in the privacy policy "How the AI uses your data": OpenAI does not train on the data and keeps it up to 30
days; insights describe a connection, not a cause; ranking makes no significant decision; model-improvement data is
pseudonymised and opt-in; vendors of record: OpenAI (US). Gemma 4 second-opinion experiments (PM-792) run on our own
servers only.

## Vendor AI governance

| Term | Our standard | Acceptable fallback | Never |
|---|---|---|---|
| Training on our data | Prohibited | Opt-out confirmed in writing | Training on by default |
| Retention | Zero data retention | Up to 30 days for abuse monitoring | Indefinite |
| Minors' data | Allowed by the vendor's terms with parental consent | Ask the lawyer | Against the vendor's terms |
| Model change notice | Notice of material changes | Version pinning | None |

## Privacy policy commitments

Extracted from `apps/web/src/legal/texts/privacy.en.ts` (the live page is stedio.io/privacy; the Hebrew file must say
the same). Read the file itself before drafting; this is a summary.

- **Data categories:** account and sign-in, persona, phone and join type, install link stats, date of birth and sex,
  height and weight, period dates, habits, calendar appointments, glucose / insulin / meals / photos / labs / activity
  / device alerts, treatment settings, equipment, device credentials (encrypted), conversations and memories, rounded
  location for weather, on-phone motion check, WHO-5 answers, opt-in usage analytics and masked session replay
  (Mixpanel, Google Analytics), weekly email record, preferences, stickers and challenges, sharing and clinic sharing,
  clinic staff data, technical data and sign-up country, watch keys and opt-in glance counts, support requests,
  WhatsApp, demo requests.
- **Purposes and bases:** contract plus GDPR Art. 9(2)(a) explicit consent at sign-up; separate consents for devices,
  WhatsApp, the external AI engine and model improvement; legitimate interest for security, email opens and
  acceptance proof.
- **Retention:** per item in the "How long we keep data" section; account data until deletion; backups 35 days; logs
  30 days; acceptance proof 7 years after deletion (hashed email).
- **Third parties:** OpenAI, Google and Apple sign-in, Apple and Expo push, Meta (WhatsApp), Mixpanel, Google
  Analytics, Google Cloud, Resend, Cloudflare, Open-Meteo, USDA, Open Food Facts, Atlassian.
- **User rights offered:** access, export, correction, deletion, restriction / objection, consent withdrawal, no
  solely automated significant decisions; WA MHMDA rights named; complaint to Israel's PPA or an EU DPA.

## PIA house style

**Trigger:** any new data category, new purpose, new recipient, new channel, or anything about minors.
**Format:** the default PIA structure of the `privacy-pia-generation` skill; privacy lines are drafted in English and
Hebrew for the policy files.
**Depth:** short; 2 to 5 real risks.
**Sign-off:** Guy decides; lawyer review through a `needs-lawyer` Jira task (not a gate while testers-only).

## DSAR process

**Volume:** low (testers). **Handler:** Guy via hello@stedio.io. **Systems to check:** the API database (Cloud SQL),
Cloudflare R2 meal photos, Mixpanel (only if name shown), Google Analytics (not findable), Atlassian support desk,
Resend logs, OpenAI (30 days). **Identity verification:** signed-in account or email confirmation. **Response SLA:**
one month (policy).

## Escalation

| Issue | Handle at | Escalate to | When |
|---|---|---|---|
| Policy or terms wording | Claude drafts redlines | Guy, then lawyer (`needs-lawyer`) | Always before publishing |
| New feature privacy check | `privacy-compliance` skill | Guy | Fail or at-risk |
| Regulator contact | — | Guy + lawyer | Always |
| Suspected breach | — | Guy + lawyer | Always (HBNR / GDPR / Amendment 13 clocks) |

## Marketing claims

**Reviewer:** Claude drafts, Guy decides; regulatory-check applies to every copy change.
**Comparative claims:** avoid naming competitors.
**Substantiation standard:** only claims the product does today; no medical or outcome claims; "not a medical device"
only in the copyright row (PM-630); never reveal algorithms; no prices ("free during the waiting list").
**Common rejected claims:** anything implying treatment, diagnosis, prediction, clinical results or a licensed
professional.

## Outputs

**Outputs folder:** `docs/legal/reviews/` in `fisha/diabetic` (dated Markdown), and the published report artifact for
Guy and the lawyer.
**Naming convention:** `YYYY-MM-DD-<topic>.md`.
**Privacy policy document:** `apps/web/src/legal/texts/privacy.{en,he}.ts`; version constant in the web legal code
and the API (`legal.POLICY`).
**Last policy sweep:** 2026-12-12 (legal review of terms, privacy and site).
**Other privacy-commitment surfaces:** cookie banner and dialog (`apps/web/src/lib/consentTexts.ts`, `fisha/consent-kit`,
cookie policy `cookies.{en,he}.ts`); App Store privacy label and Google Data Safety (not in the repo: ask Guy);
in-app consent screens (`packages/i18n` consent strings); WhatsApp templates (`docs/whatsapp-templates.md`).

**Work-product header:** `RESEARCH NOTES — NOT LEGAL ADVICE — REVIEW WITH A LICENSED ATTORNEY BEFORE ACTING`
(Role is non-lawyer). Do not mark Stedio documents "attorney work product".

**Verification log:** `docs/legal/verification-log.md`.
