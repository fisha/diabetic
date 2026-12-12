---
name: accessibility-check
description: Check a Stedio change against the accessibility law of Israel (IS 5568), the US (ADA, Section 508) and the EU (EN 301 549, European Accessibility Act), i.e. WCAG 2.2 AA. Use for every PR that touches anything a person sees, hears or operates - app, watch, website, clinic or admin web, emails, push or WhatsApp text, PDFs and exports.
---

# Accessibility check (Israel, US, EU)

Guy, 12 Dec 2026 (PM-866): Stedio is a health company and will keep being tested, so everything we build must meet the
accessibility standard required in Israel, the US and Europe. Every PR in every repository runs this skill, next to
`regulatory-check` and `privacy-compliance`, and fills in the "Accessibility check" lines of the PR template. This is
a product check, not legal advice.

## The bar: WCAG 2.2 level AA

One target covers all three markets, because each law points at WCAG:

| Market | Law and standard | What it asks |
|---|---|---|
| Israel | Equal Rights for Persons with Disabilities Act, Service Accessibility Regulations 2013, **IS 5568** | WCAG 2.0 AA (IS 5568 adopts it, with Hebrew/RTL notes); an accessibility statement with a named contact |
| US | **ADA** Title III (no technical rule; courts and DOJ settlements use WCAG 2.1 AA), **Section 508** (WCAG 2.0 AA, federal buyers), **HHS Section 504 rule** (45 CFR 84.84: WCAG 2.1 AA for web and mobile apps of HHS-funded providers, deadlines extended to 2027-2028) | WCAG 2.1 AA; clinics, health systems and B2B buyers ask for a VPAT / ACR |
| EU | **European Accessibility Act** (in force 28 Jun 2025), **EN 301 549** v3.2.1 (WCAG 2.1 AA + chapters for apps, documents and software) | WCAG 2.1 AA for web, native apps and documents; an accessibility statement |

WCAG 2.2 AA includes every 2.0 and 2.1 AA criterion, so meeting it meets all three. Never claim "certified" or
"fully compliant" anywhere: say "designed to meet WCAG 2.2 AA" and keep the statement truthful.

**No overlay widgets.** No accessibility toolbar or overlay script (accessiBe, UserWay, EqualWeb, "Nagish BeClick" and
the like). They do not make a site compliant, US lawsuits name them, and they add a third party that reads every page.
Fix the code instead.

## How to run the check

1. List what the change touches: screens and components (app `apps/mobile`, watch targets, web `apps/web`), strings
   (English and Hebrew in `packages/i18n/messages`), emails and PDFs (`services/api`), push and WhatsApp text, images
   and video.
2. Go through the rules below that apply. For each, mark **pass**, **at risk** or **fail**, with file and line.
3. Test, do not guess (CLAUDE.md: never claim it works without running it):
   - **Web** (site, clinic, admin, app-on-web): build, then inject axe-core 4.10+ with Playwright, tags `wcag2a wcag2aa
     wcag21a wcag21aa wcag22aa`, in English and Hebrew, day and night, at 1280 px and 320-390 px. Then a keyboard pass
     (Tab through the page: order, visible focus, nothing hidden under a sticky header). axe finds about a third of
     problems; the manual rules below are the rest.
   - **App**: the app-on-web export with axe (`AXE=1 node tools/e2e/duet-shots.cjs ...`, see project memory
     `stedio-wcag-aa`), plus the native rules below read in code. Say plainly when no VoiceOver / TalkBack pass on a
     device was done.
   - **Emails and PDFs**: read the generated HTML or PDF (lang, title, headings, alt, tables, contrast).
4. A **fail** blocks the merge. An **at risk** item goes into the PR and, if not fixed now, into Jira as a task
   labelled `accessibility` under PM-866.
5. Never add a "not yet accessible" list to the accessibility statement to get a PR through (PM-572): fix the gap.

## Rules

### 1. Perceivable

- Every image, icon and chart has a text alternative that says what it shows (`alt`, `accessibilityLabel`); purely
  decorative ones are hidden (`alt=""`, `aria-hidden`, `accessible={false}`). A glucose or activity chart also has a
  text summary (lowest, highest, latest, share in the person's own range) or a table.
- Video has captions; demo videos with narration have a transcript. Audio-only (voice mentor) has the text in the chat.
- Contrast: text 4.5:1, large text (24 px, or 18.5 px bold) 3:1, icons, focus rings, input borders and chart lines
  3:1 against what is next to them. Check day **and** night themes and every state (hover, pressed, disabled is exempt).
- Colour is never the only signal: glucose in or out of range, errors, required fields, chart series also differ by
  text, icon or pattern.
- Text resizes to 200% (web) and follows Dynamic Type / font scale (app) without clipping or overlap; reflow at 320 px
  wide with no sideways scrolling except tables and charts (1.4.10); text spacing overrides do not break layout.
- Structure is in code: one `h1` per page, headings in order, lists as lists, tables with headers, landmarks (`header`,
  `nav`, `main`, `footer`); app headers have `accessibilityRole="header"`.
- `lang` on every page and email (`he` + `dir="rtl"` for Hebrew); a phrase in the other language gets its own `lang`.
  Orientation is never locked (1.3.4).

### 2. Operable

- Everything works by keyboard (web) and by switch control / screen reader (app): no keyboard trap, a skip link to
  `main`, logical focus order, Escape closes dialogs and focus returns to the opener.
- Focus is always visible (2.4.7) and never hidden under a sticky header, cookie card or bottom sheet (2.4.11, new in
  2.2): use `scroll-padding-top` / `scroll-margin`.
- Targets at least 24 x 24 CSS px or spaced so a 24 px circle does not overlap a neighbour (2.5.8, new in 2.2); the
  app keeps 44 x 44 pt (Apple) / 48 x 48 dp (Android).
- Every drag or swipe action (swipe to delete, graph zoom, sliders, reorder) has a single-tap alternative (2.5.7, new
  in 2.2), and multi-finger gestures have a one-finger one (2.5.1).
- No time limit the person cannot extend, except real-time and security ones (the clinic idle sign-out warns first).
- Nothing flashes more than three times a second; motion longer than 5 s can be paused; `prefers-reduced-motion` /
  Reduce Motion turns off non-essential animation (parallax, auto-scrolling, the dial's sweep).
- Page titles say where the person is (`<Page> · Stedio`); link and button text says where it goes without the
  surrounding text; the visible label is the start of the accessible name (2.5.3).

### 3. Understandable

- Form fields have visible labels (not placeholder only), mark required fields in text, and say what went wrong and
  how to fix it next to the field; errors are announced (`aria-live`, `accessibilityLiveRegion`).
- Help (the support link, the mentor) sits in the same place on every page (3.2.6, new in 2.2).
- Sign-in has no cognitive test: paste and password managers work, codes can be pasted, no puzzle CAPTCHA (3.3.8,
  new in 2.2). Information already given in a flow is not asked again (3.3.7, new in 2.2).
- Copy is plain: short sentences, no unexplained jargon or abbreviations (eA1C, TIR spelled out once). The same thing
  has the same name everywhere.

### 4. Robust

- Native elements first (`button`, `a`, `input`); custom controls have a role, name, state and value
  (`aria-expanded`, `aria-checked`, `accessibilityState`). No button inside a button, no clickable `div`.
- Status messages (saved, synced, sent) are announced without moving focus (4.1.3).
- Valid ids, no duplicate ids, ARIA only where native HTML cannot do it.

### 5. Per surface

- **Website**: the accessibility statement (`/accessibility`, English and Hebrew) stays current: date, standard
  (WCAG 2.2 AA, IS 5568), the accessibility contact (name, email hello@stedio.io, phone or postal address as the
  Israeli regulations ask), and how to report a problem. Cookie card: reachable first by keyboard, does not trap focus,
  does not cover focused content. The help widget is keyboard reachable and named.
- **App (iOS, Android)**: VoiceOver / TalkBack labels, hints and roles; Dynamic Type up to the largest accessibility
  size; Bold Text, Reduce Motion, Reduce Transparency, Increase Contrast respected; haptics never the only feedback;
  Live Activities and widgets have labels.
- **Watch (watchOS, Wear OS)**: complications and tiles have accessibility labels with the value and its time;
  large-text and VoiceOver on watch tested or stated as not tested.
- **Emails**: `lang` and `dir`, a `<title>`, real text (no text in images), `alt` on every image, tables marked
  `role="presentation"` for layout, 14 px+ body text, contrast as above, a plain-text part, and links with clear text.
- **PDFs and exports**: tagged PDF with `lang`, title, headings and reading order, table headers, alt for charts (or the
  numbers in text); the CSV export stays as the accessible form of the data.
- **Push, WhatsApp, Live Activity text**: makes sense read aloud on its own; emoji never carry the meaning alone.

## Result in the PR

Fill in the "Accessibility check" lines of the PR template: what was tested (axe run, keyboard pass, screen reader or
"not tested on a device"), each rule area pass / at risk / fail, and any Jira keys. If nothing a person sees changed
(an API-only or data change), write "No user-facing change".
