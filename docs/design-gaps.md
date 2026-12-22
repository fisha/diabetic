# Design gaps, conflicts and decisions

The design deliverable is the Claude Design canvas, which is copied into `design/claude-design/`. The
engineering brief is `docs/handoff/Diabetes_Companion_Claude_Code_Handoff.md`. When the design and the brief
disagree, the disagreement is recorded here and is **not** resolved silently. Each item has a proposal, which is
the smallest change that fits the design, and a status.

Status values:
- **Decision needed**: Guy has to choose before the affected screen is treated as settled. Unaffected work continues.
- **Proposed**: an engineering or native adaptation. It is reversible and needs no product decision, so it will be
  applied unless Guy objects.
- **Blocked**: waiting on an external input such as clinical copy, a provider or credentials.

## A. Conflicts between the design and the brief

### G-01 · There is no Apple Health or Health Connect connection screen (**approved by Guy, 11 Nov 2026**)

**Conflict**
- The brief (§8 and Stage 4) promotes HealthKit and Health Connect into "existing connection screens".
- The design's Devices area (SET-04 and SET-05) only covers vendor devices: MiniMed 780G, Guardian 4 and the
  others. It labels them all "Planned" and has no Apple Health or Health Connect entry.
- Onboarding (ONB-11 and ONB-12) records the equipment but has no health-data permission step.

**Proposal**
- Add one row to SET-04, "Apple Health" on iOS and "Health Connect" on Android. It opens the existing SET-05 device
  detail layout and reuses SET-05's states: none, explain, connecting, connected, stale, partial (needs one more
  label), failed, disconnected and revoked.
- Do not add an onboarding step. The connection is offered later from Profile, in context.

**Why it is needed:** without this there is no designed place to ask for health permissions in Stage 4. The
Stage 2 spike does not need the UI.

### G-02 · The minor, guardian and "who is setting up" steps conflict with the adult-only scope (**approved by Guy, 11 Nov 2026**)

**Conflict**
- The brief (§4) says the initial audience is adults, and pediatric and caregiver workflows need a separate
  specification.
- The design has ONB-02 ("Who is setting up: self, parent, guardian") and ONB-05 (a minor and guardian step, with
  the guardian card labelled Planned).

**Proposal**
- Remove ONB-02 from the runtime flow.
- Keep ONB-04 date of birth. Under 18 shows ONB-05 as an "not available yet for under 18" stop screen, using the
  existing layout without the guardian card.
- Store nothing beyond the age-gate result.

**Alternative:** keep both steps as designed, but behind a disabled feature flag.

**Applied in 2.5:** the under-18 stop screen without the guardian card or "notify me". Correction found while
building: board 14 lists ONB-02 as "Who is setting up", but the Onboarding board has no such choice. Its step there is
"What your companion does" (can / can't, emergency number). That step has nothing to do with minors and carries the
safety limits, so it is kept. The only guardian elements were on the minor screen, and they are removed.

### G-03 · Populated states use demo data, and many screens lack an approved empty state (**approved by Guy, 11 Nov 2026**)

The brief (§3) says a new account starts empty and shows approved empty states.

**Empty states the design supplies**
- Overview: `isNew` and `chartEmpty`
- Journal: `empty`
- Memory: `noMem`
- Check-ins: `noUpcoming`
- Insights: `fbNone` is feedback only and is **not** an empty insights list
- Meal recents: none

**Missing empty states, with proposals**

| Screen | Proposal |
|---|---|
| COM-03 context card with no reading yet | Hide the card. The orb and greeting stay. |
| COM-11 history with no conversations | One line, "Nothing here yet". Reuse the Journal empty style. |
| OVR-03 insights list with no insights | Reuse the Overview `isNew` copy pattern: "Insights appear after a few days of records". |
| OVR-02 week/month with no data | Reuse the existing `d.na` "not enough data" bars. |
| MEAL-01 recent meals list | Hide the section. |
| WD-01 to WD-05 web dashboard, all empty | Reuse the `d.na` bars and a table "No records in this period". |
| RTN-01 familiarization day 1 with nothing learned | Reuse the "What I've learned" card with "Nothing yet". |

Each of these needs approval before it is treated as settled UI (brief §2).

### G-04 · Services that are not configured have no designed disabled state (**approved by Guy, 11 Nov 2026**)

The brief (§3) says actions that cannot work yet must be explicitly unavailable.

**Where the design has no such state**
- Voice (COM-01): `unavail` exists, but it is styled as a temporary outage.
- Meal analysis: `down` exists as an outage.
- Billing (SUB-02).
- Voice previews (ONB-17).
- Export and delete jobs.
- Device connect.

**Proposal**
- Reuse the existing outage states with a neutral copy variant: "Not available in this build".
- For meal analysis, keep "Describe" and "Enter manually" active.
- On SUB-02, show plans with the buy button disabled.

### G-05 · Clinical copy is placeholder (blocked)

**Affected copy**
- COM-06 low reading panel
- The `sys.disclaimer` string
- Insight disclaimers
- Escalation wording

Board 13 marks all of it "Clinical review". The brief (§10) says not to invent thresholds or escalation text.

**Proposal**
- Ship the panel structure with the copy key wired.
- Release builds refuse to show any string still marked `needsClinicalReview`. Development builds show it with a
  visible "Clinical review" label.

**Needs:** reviewed text from a clinician for each market.

### G-06 · Clinical thresholds appear in the design (decision needed)

**Thresholds in the design**
- Time-in-range band 70–180 mg/dL
- "Days under 70 % sensor coverage are shown as not enough data"
- Stale reading after 15 minutes
- Glucose input range 20–600 mg/dL

**Proposal**
- Keep every value in one reviewed `clinicalConfig` file with a source note.
- Use the design values only as `UNREVIEWED_DEFAULTS`, until reviewed.
- Show the target band only when the user has set a target (see G-07).

### G-07 · Treatment defaults could look like the user's own settings (**approved by Guy, 11 Nov 2026**)

**Conflict**
- SET-03 and ONB-13 show demo ratios.
- The graph shows a 70–180 band.
- The brief (§7 profile) says not to create defaults that appear to be the user's treatment settings.

**Proposal**
- Ratios start empty, using the existing "Not set" state.
- The target band is hidden until the user enters a range in SET-03.
- The Overview graph keeps the axis labels without a band.

### G-08 · Only part of the copy is translated (decision needed on who translates)

**Current state**
- Onboarding and Companion are in EN, HE, AR and RU in the design. The app has EN and HE only since 17 Nov 2026 (G-99).
- Meal, Overview, Journal, Routine, Settings, Membership and the web dashboard are English only.

**Proposal**
- In Stage 2, extract every string into `packages/i18n`.
- Draft HE, AR and RU for the missing screens, all tagged `translation-review`.
- Native-speaker review before release.

This is copy, not new UI.

### G-09 · Avatars and equipment art are simple SVG drawings (decision needed)

**Conflict**
- The brief (§7) asks for "approved mature illustrated companions" and "approved illustrations" for equipment.
- The design has 4 simple illustrated avatars plus an orb. Equipment uses generic category glyphs (pump, patch,
  sensor, shell, pen), not product images.

**Proposal**
- Implement exactly these SVGs as the approved art.
- Do not use vendor product photos or logos, for trademark reasons.
- Swap in final illustrations later if Guy commissions them.

### G-10 · The voice catalog is a placeholder (blocked)

ONB-17 and SET-06 show "Voice A, B, C". The brief says not to invent voices or language support.

**Proposal**
- Render the list from the provider catalog API once a provider is chosen.
- Until then, the step shows the G-04 unavailable state and keeps the conversation language choice.

## B. Inconsistencies inside the design

### G-11 · The screen ids in the board files differ from the inventory board (proposed)

**Examples**
- Onboarding.dc.html comment "ONB-02 Consent" is ONB-01 on board 14.
- Companion "COM-03" is history in the file but the context card on board 14.
- Settings "SET-02" is treatment in the file but SET-03 on board 14.

**Proposal**
- Board 14 ids are canonical. `docs/design-inventory.md` maps both.
- Test ids use the canonical ids.

### G-12 · The web dashboard has no sign-in screen (**decision taken, 11 Nov 2026**, under Guy's "build everything, ask at the end")

**Conflict**
- The website nav has "Sign in", and the dashboard shows "Signed in as …".
- No web sign-in, recovery or session-expired page is designed.

**Proposal**
- Reuse the mobile AUTH-02..05 layouts in a centred 440 px card on the web. These are the same fields and copy.

**Implemented**
- A centred sign-in card with the mobile fields and copy. Recovery keeps its G-04 state (no email provider).
- 23 Nov 2026 (PM-470): the session no longer lives in memory only. The refresh token is in an HttpOnly, Secure,
  SameSite=Strict cookie that page scripts cannot read, so a reload or a new tab stays signed in; the short access
  token stays in memory and nothing about the session is in browser storage. The card's note says so.

### G-13 · Theme setting: "System" option missing (proposed)

**Conflict**
- SET-08 offers Day and Night, and its helper text says "Follows your phone's setting by default".
- There is no way to go back to following the system once Day or Night is picked.

**Proposal**
- Make it three chips: System, Day, Night.
- Default to System.

### G-14 · Quick log entry point (proposed)

**Conflict**
- Components.dc.html describes a centre "Log" button in the tab bar.
- The phones (the reference) show 4 tabs and open Quick log from the Companion quick actions and from the
  Overview and Journal header "+".

**Proposal:** follow the phones.

### G-15 · Device selection lists named products (decision needed later)

**Conflict**
- ONB-11 and ONB-12 list MiniMed 780G, Omnipod 5, t:slim X2, mylife YpsoPump, Guardian 4, Dexcom G7 and
  FreeStyle Libre 3 with model numbers.
- 28 Nov 2026 (PM-645): Guy asked for more real sensors in the list (Simplera Sync, Simplera, Guardian Sensor 3,
  Dexcom G7 15 Day, G6, ONE+, Stelo, FreeStyle Libre 3 / 3 Plus and 2 / 2 Plus, Eversense 365 and E3). Same row
  layout; the stored `libre3` keeps its name "FreeStyle Libre". No connection, reminder or rated-days change.
- The brief (§7) says selecting equipment never implies a connection. The design follows that.

**Proposal**
- Keep the catalog as server-side data so it can be corrected without a release.
- Before release, legal should review the use of product names.

### G-16 · Contrast below the handoff's own thresholds (decision needed)

**Conflict**
- The design handoff requires 4.5:1 for body text and 3:1 for large text and graphical marks.
- `pnpm --filter @steady/tokens contrast` measures these pairs from `tokens.json` below that:

| Theme | Pair | Use | Measured | Needed |
|---|---|---|---|---|
| Day | `below` #E39A72 on white | glucose mark | 2.30:1 | 3:1 |
| Day | `inrange` #7FA6C9 on white | glucose mark | 2.56:1 | 3:1 |
| Day | `above` #B597D3 on white | glucose mark | 2.52:1 | 3:1 |
| Day | `tertiary` #8E8E93 on `group` #F5F5F7 | tertiary text | 2.99:1 | 3:1 |
| Night | white on `accent` #14958D | primary button label | 3.68:1 | 4.5:1 |

**Proposal** (colours checked with the same script)
- Day glucose marks: below #C26A3D (3.87:1), in range #5A86AE (3.85:1), above #9572B8 (3.91:1). The night values
  stay as they are, so the hue would differ between day and night. That changes the handoff rule "glucose marks keep
  their hue in both modes".
- Day tertiary: #86868B (3.33:1 on group).
- Night accent: #0F837C (4.61:1 with white).

Until Guy decides, the tokens are implemented exactly as designed. The check lists these 5 pairs as known (G-16)
and fails on any new failure.

### G-17 · Button colours on board 12 that are not tokens (proposed)

**Conflict**
- The destructive button uses #FBE9E4 / #8A2A12 by day and #42241C / #E6A08F at night. In tokens.json those day values
  are only the "clinical" annotation label, and the night values differ.
- The disabled button uses a warm beige (#E7E2D9 by day, #453F35 at night) left over from the earlier direction. It
  is not in tokens.json.

**Proposal (implemented, reversible)**
- Destructive: `dangerBg` / `dangerText`, generated from `color.label.clinical-*`. The text contrast is 7.4:1 by day and
  8.1:1 at night (#F1AE9C on #3C1F18).
- Disabled: `surfaceFill` with `tertiary` text, which are neutral tokens in both themes.

### G-18 · Meal, Overview and Journal states without a service (proposed)

- "Use this photo" while the food provider is not connected reuses the "service down" layout (MEAL-04b) with the
  text "Photo analysis needs the food provider, which isn't connected yet. The photo wasn't sent or saved." and the
  actions Enter foods manually and Retake photo. The board's "Try again" is left out because it cannot succeed.
- Find foods (MEAL-10), food search (MEAL-06/07) and Save meal show the G-04 banner; the typed text and the items
  stay on screen.
- Recent meals (MEAL-01) are hidden while there are none; the board shows two examples.
- The insight detail, summary, journal entry detail and edit, analyzing and saved screens have no runtime route
  yet, because nothing can open them without data. They exist as components and in the dev previews.
- The saved screen's companion line and meal name ("Lunch") come from the companion and the meals API; the preview
  uses the board's text.

### G-19 · Settings, Routine and Membership without services (proposed)

- The account card on SET-01 says "Not signed in" instead of a name and email, because accounts are not connected.
- Diabetes profile and treatment edits reopen the onboarding steps instead of the board's inline editors. Same
  fields and validation; the inline editors can follow once a profile API exists.
- Check-in frequency uses the three onboarding answers (only when I start, a few times a day, more at first) instead
  of the board's Fewer / Balanced / More while learning, so onboarding and settings agree. Needs a decision.
- Increase contrast was shown as "Coming soon" (no high-contrast palette in the design); removed at Guy's request, 24 Nov 2026 (PM-499).
- Membership has a runtime state the board does not have: "Membership isn't set up yet" (no trial, no billing).
- The snooze, change-time and pause sheets, the paused banner and the clear-all memories dialog are not built yet,
  because nothing can be snoozed or paused without the check-in service. They will be built with Stage 3.
- RTN-07 (lock-screen notification) is Stage 3. G-13 (System theme option) is still open.
- The annual plan's "[SAVING]% less" line is left out until real prices exist.

### G-20 · Website and dashboard without services (proposed)

- Store buttons are shown disabled with "Steady isn't in the App Store or Google Play yet." The board links them.
- Prices and the trial length are open, so the membership card says they aren't final. The board's
  "[PRICE_…]" placeholders and the 14-day trial line appear only in preview builds.
- The support email (support@[domain]) is left out until there is a domain.
- The dashboard has no sign-in (G-12): a "Not signed in" card replaces "Signed in as Dana K." and every section
  shows an empty state. The board's demo figures are not shown.
- The footer text uses a fixed light grey: the board's `--line` is unreadable on the night footer.
- At phone width the dashboard navigation stacks above the content, as the board's flex layout does. A compact
  phone navigation is not designed.

### G-21 · Solid destructive button colour (proposed)

The boards draw "Delete account permanently", "Delete entry" and "Remove all" with a solid red `#B5371A`
(disabled `#E3B5A6`). Neither colour is in `tokens.json`, and no night value exists. The app uses the soft danger
tokens (`dangerBg` / `dangerText`). Proposal: keep the soft style, or add `danger` and `dangerDisabled` tokens with
night values checked for contrast.

### G-22 · Stage 3 states the boards don't show (proposed, implemented)

- Account errors on AUTH-02/03/05: wrong email or password (one message, so it doesn't reveal whether the email
  exists), email already registered, no connection, server error. Shown as an error banner above the fields
  (`onb.a_e_*`, 4 languages, translation review pending).
- A failed journal reload keeps the entries already shown and says nothing; a first load that fails shows the empty
  journal. Proposal: a small "Couldn't refresh" note, to design.
- JRN-06 correction edits glucose in mg/dL only (as the board), so a reading entered in mmol/L becomes mg/dL in its new
  revision; the original stays in the history. The reason chips are not sent: the API has no reason field yet.
- The onboarding draft is kept per device, not per account: another account signing in on the same phone would see
  it. Proposal: clear the draft on sign-out once the profile is saved, or key it by account.
- ~~Delete and "hide from summaries" in the entry detail still show the G-04 note.~~ Both work since the records
  slice (soft delete, hide).

### G-23 · Conversation and follow-up states the boards don't show (proposed, implemented)

- Notes (symptoms and free text) appear under the Journal's "Companion" filter, next to check-ins, because the boards
  have no Notes filter. Proposal: keep, or add a Notes chip.
- Check-in suggestions from the companion and the answer chips on a follow-up notification are not drawn; they use the
  existing chip and card components.
- The text shown when a reply is withheld because it read as a dose recommendation is placeholder copy and needs
  **clinical review** (G-05). Nothing about doses is ever shown.

### G-24 · Meal analysis (proposed, implemented)

- Provider: OpenAI vision through the server, instead of LogMeal or Passio. One provider for the companion, voice and
  photos, and no second contract. Food search uses USDA FoodData Central.
- The board's analysis step 3 is merged into step 2: progress shows only what really happened (upload, then
  analysis), never a timer.
- A meal in the journal is titled by its carbs ("Meal ≈ 45 g carbs"), with the foods in the detail, because
  the board's titles ("Lunch") are sample text with no source in the record.
- A food of your own can be added only when search has no matches. Proposal: also offer it under the results.
- Dictation on the description screen is wired to the voice transcription service (Dictate, then Finish).

### G-25 · Insights without a target range (proposed, implemented)

- Insights need the person's own target range from onboarding. Without one, Overview and Insights show
  `ins.no_band` ("set your range") instead of patterns.
- The counting rules (a pattern is recurring when seen on at least 3 days and on at least half of the days with
  readings in 14 days; a first impression when seen on 2) are product rules, not clinical thresholds. Wording needs
  clinical review.

### G-26 · Voices and live conversation (**decided by Guy, 11 Nov 2026**, implemented)

Guy asked for the voice conversation to run on OpenAI's live model, in the voice and with the name the person chose,
knowing the person's name, greeting by time of day and asking questions. Done as follows:
- **Voice choice** (ONB-17 and SET-06): the provider's own voices (Marin, Cedar, Alloy, Ash, Ballad, Coral, Echo,
  Sage, Shimmer, Verse), the ones both the speech and live models offer, with "Play a sample" (a fixed sentence with
  the companion's name). This replaces G-10's placeholder catalog. Default Marin.
- **What the companion calls you** (ONB-18 and SET-06): a new optional field, not on the boards.
- **Greeting and initiative**: the prompt greets by the person's local part of day (morning 05-12, afternoon 12-17,
  evening 17-21, night) and asks one short open question at a time, never about doses.
- **Live conversation** (OpenAI GPT-Live, `gpt-live-1`, as in mixmaster-pro's Maya; moved from gpt-realtime after the
  first real try got no answer) in the web build: Talk opens a conversation the companion starts, the person
  talks freely and can interrupt (Stop), Finish ends it. Every reply is held on the server until its words pass the
  dose check, so a reply starts about one reply-length later than raw live audio would. Turns are stored in the
  thread like text. Phones keep one spoken turn at a time, in the chosen voice, until a native audio streaming module
  is added in a dev build.
- Echo: in a browser the phone's own echo cancellation keeps the companion from hearing itself; on a loudspeaker it
  can still cut itself off. To check on Guy's phone.

### G-27 · Export and photo keeping details (proposed, implemented)

- PDF column headings are partly English (for example `value_mgdl`), so other apps and clinicians read the same names
  as the CSV. Proposal: translated headings in the PDF only.
- "Notify me when ready" sends no push yet (no push credentials); the export screen shows the file when it is ready.
- "Delete after analysis" deletes the photo as soon as the meal is saved; "Keep 90 days" is enforced by the worker.

### G-28 · Apple Health and Health Connect screen (proposed, implemented)

The device detail board shows a vendor sign-in. The health store connection uses the same screen with its own words:
- Connect, then "Before you connect" (what is read, from when, and that nothing is written), then the system
  permission sheet, then Connected with the last sync and how many readings it added.
- Refused permission shows "Not connected" with "Open {store} settings". Apple Health never says whether reading was
  refused, so after a sync with no readings the iPhone screen adds a note on where to check.
- A web browser or a phone without the store shows "Not available" with "Log a reading".
- Disconnect asks the board's keep / remove question. Disconnecting stops reading; the system permission stays until
  the person removes it in the store. Readings removed this way don't come back when connecting again.
- Readings are labelled with the store ("Apple Health", "Health Connect") in the journal, overview and dashboard. A
  source that writes every few minutes is treated as a sensor; other readings as a meter.

## C. Native adaptation (proposed)

| Topic | Design (web prototype) | Native implementation |
|---|---|---|
| Phone frame | 390 × 844 with 54 px top padding | `react-native-safe-area-context`; layouts flex to any width from 320 to 430 pt. Tablet is out of scope until designed. |
| Text size | 3 fixed steps (16/20/24 base) | `allowFontScaling` with Dynamic Type / font scale up to 200 %. Layouts are checked at 100, 130, 160 and 200 %. |
| Bottom sheets | CSS slide-up, scrim tap to close, "Discard this entry?" | `@gorhom/bottom-sheet` with keyboard handling via `react-native-keyboard-controller`, Android back closes, the same discard dialog |
| Charts | SVG with absolute-positioned hit areas | `react-native-svg` paths. Scrub uses a gesture-handler pan plus accessibility hourly focus points. Time axis is always left to right. |
| RTL | `dir` attribute per board | `I18nManager.forceRTL` requires an app reload when the direction changes. The language screen warns before reloading. Paragraph direction is set per text by AppText (PM-159): the app language's by default, `auto` for the person's own words, `ltr` for numbers. |
| Day / Night | CSS variables switched by `data-theme` | `useColorScheme` plus the user override, through a ThemeProvider of tokens |
| Fonts | System stack with web fallbacks | The platform system font in the app (no bundled fonts). Web: system stack with Inter, Rubik and IBM Plex Sans Arabic from Google Fonts (OFL). |
| Font weight 650 | Variable-font weight 650 for titles | React Native accepts only the standard weights, so 650 renders as semibold (600) natively. The web keeps 650. |
| Haptics, captions | Toggles | `expo-haptics`; captions come from the provider transcript stream |
| Notifications | Lock-screen mock | `expo-notifications` categories with actions. Content is generic by default (no glucose values on the lock screen). |
| Purchase sheet | HTML mock | Native StoreKit / Play Billing sheet. Not app UI. |

## D. Missing assets

- The app icon, splash screens (day and night) and store artwork are not designed.
- Illustrations for empty states: the design uses text and icons only, so none are needed.
- The orb animation exists only as CSS keyframes (breathe 6 s, listen 1.6 s, speak 0.9 s). It will be reproduced
  with Reanimated, and no Lottie file is needed.

### G-29 · CareLink connection (**decided by Guy, 11 Nov 2026**, implemented)

Guy asked for MiniMed pump and sensor data through CareLink, with the CareLink username and password entered where
devices are chosen. Medtronic has no public API, so the connection is unofficial (the way the CareLink Connect app signs
in). Guy asked (11 Nov 2026) not to show the "unofficial" note to the person, so the screen no longer carries it. New row on SET-04 "MiniMed · CareLink" and a screen on the SET-05 pattern: username,
password, region (outside the US / US), Connect; when connected, the last reading, the pump model, Sync now and
Disconnect (keep or remove imported readings). Not on the boards. Readings are labelled "CareLink" like Apple Health ones.
The EU sign-in page carries a captcha. Guy chose (11 Nov 2026) to also have a sign-in on CareLink's own page, where he
answers the captcha himself (nothing tries to answer or avoid it): "Sign in on CareLink's page" opens the page in the
phone app (WebView, needs the development build) and hands back the address CareLink returns; on the Mac,
`scripts/carelink_browser_sign_in.py` does the same in a browser window. After that the server keeps the connection by
refreshing its token; if CareLink ends it, the screen asks to sign in on the page again.

Deviation from the brief (section 8, device-account passwords and unofficial connectors): Guy explicitly accepted the
unofficial connection, including the encrypted saved password path, on 11 Nov 2026 ("מקובל עליי").

### G-30 · Latest reading above the companion's talk button (**requested by Guy, 11 Nov 2026**, implemented)

Not in the boards. A small centred pill fixed under the header (value and unit; time, source and age), only when a reading
exists; one line while a conversation is going or in text mode (Guy's follow-up, 11 Nov 2026).

### G-31 · Pump alerts and messages on the CareLink screen (**Guy's request, 11 Nov 2026**, implemented, review pending)

Not in the boards. CareLink sends only fault ids; texts come from paul1956/CareLink's MIT-licensed English table and
include the pump's own clinical wording (alerts, limits). Shown as the pump's words with the code and a note that they are
unreviewed. Needs the clinical review (G-05) and translations before a release.

### G-32 · Insights range from the pump's alert limits (**recommended to Guy, 11 Nov 2026; decision card open**, implemented)

With no target range typed, insights, time in range and the Overview legend use the low and high alert limits set on the
pump (CareLink `limits`, latest entry), labelled as such. A typed target always wins. Reverted if Guy picks "profile only".

### G-33 · Companion tab shows the breathing orb without a label (**requested by Guy, 11 Nov 2026**, implemented)

Replaces the board's small dot and "Companion" label: a 46 px orb with the companion's gradient and the idle breathing
motion (still with reduced motion). The tab keeps its accessible name.

### G-34 · Routine and meal patterns from the person's data (**Guy's "brain" request, 11 Nov 2026**, implemented)

`services/api/steady_api/routine.py`. Product rules, not clinical ones: last 14 days; a usual meal time needs meals in
that slot (breakfast 04-11, lunch 11-16, dinner 16-23) on 3+ days; a meal's insulin is the nearest non-automatic bolus
from 60 min before to 30 min after; the two-hour change uses the sensor reading nearest the meal (within 15 min) and
nearest two hours later (within 20 min); a pattern needs 3+ meals (timing: 3+ in each group, "before" = 10+ min early).
Shown as insight cards on the Overview (no range needed), given to the companion, and used for app check-ins: one per
meal slot per day when the usual time passed by 1-3 h with no meal logged, within the person's frequency choice and
quiet hours, withdrawn if a meal is logged first. Correlation only; worded as such. Needs the clinical review (G-05).
PM-407 (Guy, 22 Nov 2026: a dinner question came the next morning on WhatsApp after a late dinner was logged, with a
breakfast question at 11:02): a meal check-in is about that meal in that part of the day only. Any meal since the slot
began counts (a dinner after 23:00 too), and so does a meal entered after the question with an earlier time. No meal
question is made, sent, or released from behind a WhatsApp template once its part of the day is over or the meal is logged.

### G-35 · Health store deletions and the "not updated" state (proposed, implemented)

Brief section 8 asks for imported-record corrections and deletions and an honest stale state. Each sync sends its
readings in batches, each with the stretch of time it covers; the stretches run without a gap over the whole read
(the last day again, or 30 days on the first sync). A reading from that store inside a stretch that the phone no
longer has was deleted in the health app (an edit there is a delete plus a new sample), so it is removed here too and
the screen says how many. Readings the person corrected in Steady are kept. An empty read never removes anything,
because Apple Health returns nothing when reading is refused. The screen shows the newest reading's time apart from
the last sync time, and "Not updated since …" when the last successful sync is more than a day old (a product rule).

### G-36 · First days from the person's records (proposed, implemented)

RTN-01 now reads `GET /insights/familiarization` (`routine.familiarization`). Product rules: the first three local
days from account creation are "getting to know your routine"; a day card counts entries (records and readings, sensor
streams not counted); a meal time seen on 2 days is a first impression and on 3+ days fairly consistent, with "N of M
days" (M = days with any record). "Still unknown" lists the meal times not seen yet and whether there are no readings,
meals or insulin records (missing insulin records never mean insulin was not taken). The companion gets the same day,
first impressions and unknowns, and is told to ask about one missing thing at a time and to call anything a first
impression. Suggested check-in toggles and the first-days summary (RTN-02) stay empty: the app's meal check-ins come
from the routine (G-34) instead, and the summary needs its own decision.

### G-37 · Facts and impressions in memory (proposed, implemented)

Brief section 6 asks to store facts, hypotheses, preferences, treatment settings and pending tasks apart. Preferences,
routine and health facts are memory groups; treatment settings are the profile; pending tasks are follow-ups. A
hypothesis is a memory with kind "impression": the companion saved its own impression (`remember` with
`stated=false`). Routine > Memory shows it as "{name}'s impression, not confirmed" with the same Edit and Remove;
editing it makes it the person's fact. The companion gets impressions in their own list, told not to treat them as
facts and to check one with the person when it fits. Migration `c3d4e5f6a7b8`.

### G-38 · Routines, the meal before/after wording and the estimated A1c (**Guy's request, 11 Nov 2026 night**, implemented)

Guy: "insights are the key"; find routines and say what to do. `services/api/steady_api/findings.py`, product rules:
14 days; a routine needs 3+ meals or days. Foods: by item name, with a reading at the meal (within 15 min) and two
hours later (within 20 min); "usually above your range" when at least half end above the person's own range high,
"usually in range" when more than half end in it. Late meals: 21:00 to 03:00 on 3+ days; mornings (05:00-08:00) after
them against other mornings. Pump: CareLink alerts kept in `device_events` (suspend on/before low 803/809/811; high
alerts 816/817/823/3.330/3.335; leaving automatic mode 819-841) on 3+ days, at the time of day they gather. Good: insulin
at least 10 minutes before eating on more than half the meals with insulin; a time of day in range on more than half of
its days. Advice is fixed text: check the carb count, and talk with the care team about the insulin for it; never an
amount. Meal patterns now say the middle value before and two hours after ("before lunch around 160, two hours later
230"). Estimated A1c: the published GMI formula (3.31 + 0.02392 x mean mg/dL) over the longest of 90/30/14 days with
70 % of sensor readings, labelled an estimate. All of it goes to the companion as [good]/[watch] lines with the mentor
instruction to praise first and coach one thing. Needs the clinical review (G-05).

### G-39 · All Apple Health / Health Connect types (**Guy's request, 11 Nov 2026 night**, implemented-unverified)

Besides glucose the phone reads heart rate, resting heart rate, heart rate variability, steps, active energy, walking
distance, weight, dietary carbohydrates, insulin delivery (Apple Health only; basal or bolus), oxygen saturation,
sleep stages and workouts, each with its own permission, and sends them to `POST /health-data/samples` in windowed
batches (deletions follow as for glucose). Kept in `health_samples` with the store's ids, units and source app;
removed with "Remove imported readings". The companion gets the last day's steps, active energy, workouts, latest
heart rate, resting heart rate, sleep and weight, and the heart rate at each insulin record today (Guy's example).
"Before you connect" gains one line on what else is read. Not yet shown on its own screen and not yet used by the
routines; that needs data from a phone first. iOS and Android bundles build; nothing ran on a device.

### G-40 · Lock-screen widget: this hour of the day (**Guy's request, 11 Nov 2026 night**, implemented-unverified)

Not in the design; Guy asked for it. An iOS WidgetKit target (`apps/mobile/targets/widget`, through
`@bacons/apple-targets`) for the lock screen (rectangular and inline) and the home screen (small). For each local hour
the app writes one line into the shared App Group, from `GET /insights/hours` (the last 14 days at that hour, each
day by its middle value): "Often above your range around now: 3 of 4 days", "Usually in your range…", "Often below…",
or "Not enough readings at this hour yet" (fewer than 3 days). Words only, no glucose values, because the lock screen
is visible to others (brief section 9). The widget moves to the next hour's line by itself; the lines are refreshed
when the app is opened. It needs a new development build (native code) and the App Group capability, which EAS adds.
Android has no widget yet.

### G-41 · Lock-screen Live Activity: this hour's line on its own (**Guy's request, 12 Nov 2026**, implemented-unverified)

Not in the design; Guy asked for a card that appears on the locked phone without adding a widget ("כמו סוג של push
אבל מעוצב אחר"). An iOS Live Activity: when the person leaves the app, it shows the widget's line for this hour (G-40,
words only) with a bar that runs to the end of the hour, on the lock screen and in the Dynamic Island. Opening the
app refreshes it. It is not an alarm and carries no reading, so it cannot pass for a CGM alert (brief section 8).
`expo-live-activity` 0.4.2 starts it (its own config plugin clashes with `@bacons/apple-targets`, so only its native
module is used); the view is `targets/widget/HourActivity.swift` in the existing widget target, with a copy of the
module's attributes type. Limits: iOS ends it after 8 hours at most, it cannot change hour by itself without Live
Activity pushes from the server (APNs, not built), and if the person swipes it away it stays away until the next
day. iOS Settings can turn Live Activities off for Steady. Needs a new development build; not built in Xcode or run on
a phone.

Update, 12 Nov 2026 (Guy's requests): the card now leads with the latest reading as it was when the app was left
(value, unit, the person's range tag, its time and a running "x min ago" that iOS counts, so an old value reads as
old). This departs from the brief's "no glucose values on the lock screen" at Guy's explicit request; anyone who sees
the phone can read it. The hour line became a three-hour part of the day (`GET /insights/hours?span=3`, eight parts
from "late night" 00-03 to "night" 21-24, each with an SF Symbol sun or moon) with a bar to the end of the part.
Colours are the app's tokens; no red and no urgency. The reading travels as JSON in the module's `imageName` field and
the icon in `dynamicIslandImageName` (the module's state has no other free fields). Swift not compiled here; needs
the new build.

### G-42 · Kept insights, follow-up updates and insight pushes (**Guy's spec, 12 Nov 2026**, implemented-unverified)

Guy's 12 Nov 2026 spec: insights analysed in the background with no goals, questionnaires or logging required; one
server source of truth for the app and the website; pushes separate from insight generation. Additions only; the
existing screens, navigation and flows are unchanged.

Server (`services/api/steady_api/tracking.py`, tables `insight_topics`, `insight_updates`, `insight_pushes`,
migration `c4d5e6f7a8b0`):
- Each insight key is one topic per person, with a status (active, ended, insufficient, corrected), first seen,
  last seen, changed, version, and provenance: sources, the period checked, when it was analysed, data completeness
  (share of days with readings) and certainty (low, medium, high from the days or meals it rests on and coverage).
- Updates: `new`, `changed` (the fingerprint moved), `continuing` (a periodic follow-up), `ended` and `corrected`.
  Each has a dedupe key, so reruns and retries never make the same update twice; a follow-up's key carries its date,
  so it is never blocked as a duplicate of the first finding.
- A follow-up is made only when the interval has passed and there is fresh data: at least 7 of the recent days with
  data covering 50% of them. Without fresh data nothing is said to continue, end or be stable. A pattern is called
  ended only when the recent data was sufficient; otherwise its status is `insufficient` and no update is made.
- Editing, deleting or hiding a reading or record marks a correction; dependent topics that change or disappear are
  marked `corrected` (shown, never pushed).
- The first analysis for someone is a baseline: listed, never pushed.
- Read state: `POST /insights/{key}/state` (`seen` or `read`, via `app`, `web` or `push`). A push is never a read.
  Unread means not read since the last change or update. `GET /insights` returns `topics` and `analyzed_at`;
  `GET /insights/updates` lists updates with their push state.
- Pushes (`push_due`): only `new`, `changed` and `continuing`; skipped when the topic was already read, when pushes
  are off, during quiet hours (the person's check-in quiet hours, else 21:00-08:00 in their time zone), above the
  weekly cap, or within 20 hours of the last insight push. Several pending updates go as one digest. An update not
  sent within 3 days is dropped, not resent. The text is generic, with no values; the data carries the insight key
  (or the list for a digest), and a tap opens that insight (the app's Overview then the insight).
- The worker analyses everyone due every 6 hours (`RUN_EVERY`), whether or not the app is open.

Defaults and where to change them:
- Follow-up interval per topic: 14 days. Person: Settings > Notifications (app) or the settings page (website),
  7, 14 or 30 days (`insight_interval_days`, API accepts 7-60).
- Insight pushes a week: at most 2 (`insight_push_week_cap`, 1-7; the screens offer 1, 2, 3). Pushes on by default
  (`insight_push`).
- Code constants in `tracking.py`: `RUN_EVERY`, `FRESH_DAYS`, `FRESH_COVERAGE`, `MIN_PUSH_GAP`, `PUSH_MAX_WAIT`,
  `DEFAULT_QUIET`.

App and website: a "New" or "Updated" tag on unread cards, the latest update line ("Follow-up from ...: also seen in
the N most recent days with data"), a "Where this comes from" block, the last-analysed time (marked when older than a
day) and a note when unread topics were corrected or ended. The app marks an insight read when its detail opens; the
website when "Where this comes from" is opened. Not in the design: the tags reuse the existing badge, the rest is
footnote text in the existing cards. Push delivery to a phone is untested end to end.

### G-43 · Daily progress check and small wins (**Guy's request, 12 Nov 2026**, implemented-unverified)

Guy asked for a daily automatic check of the person's progress and a gentle celebration of small wins, in the app and
on the website, inside the existing insights. Additions only: a win card in the existing insight card look on the
Overview (app) and the Insights page (website), a confetti burst, and one setting.

Server (`services/api/steady_api/progress.py`, tables `progress_checks` and `achievements`, migration
`d5e6f7a8b9c1`, `GET /progress`, `POST /progress/{id}/state`):
- Once a day per person (worker, or on opening), for the last complete local day: that day against the day before,
  and the last 7 days against the 7 before; every result is kept (`progress_checks`).
- Measures: share of readings in the person's own range, share below it, and low episodes (3 readings in a row below
  the range, at most 15 minutes apart). The range is the typed one, else the pump's or CareLink's. Lower glucose is
  never progress by itself.
- Fair or nothing: a day counts with at least 70% of a sensor's readings; a week with at least 5 such days. Missing
  data is never progress, stability or decline.
- Wins (product defaults in `progress.py`, not clinical targets; for clinical review):
  - a better week: time in range up at least 5 points;
  - less time below: down at least 1 point and at least a third, from at least 2%, with time in range not falling more
    than 2 points;
  - a good day: at least 10 points above the day before and 5 above the previous week's mean (one good day against one
    bad day is noise);
  - steady: 4 fair weeks within 5 points of each other with time below not rising; said as steady, not as progress,
    and not counted as improvement.
- Safety gate: in the same comparison, more time below the range (over 0.5 points) or more low episodes blocks every
  win; the check records that it was blocked.
- Words say what was measured, over which days, on how many full days, and that it does not show the cause. No meals,
  no insulin, no "thanks to us", no score; nothing at all on days without a win.
- Duplicates: each win has a unique dedupe; a week win at most once a week, steady once per 4 weeks; reruns change
  nothing. A correction (edit, hide, delete) re-checks the last 14 days and withdraws wins no longer supported.
- Pushes: only the week wins, through the insight push policy (G-42: off switch, quiet hours, weekly cap, 20-hour gap,
  digest), generic text with no values ("Something went well this week"); never when the win was already seen or was
  withdrawn. Daily wins and steady stretches are shown, never pushed.
- Celebration: a week win gets a short confetti burst once, in whichever interface opens it first (kept on the
  server); off with the "Celebrate small wins" setting (app Settings > Notifications, website settings), and never
  with the system's reduce-motion setting.
- Internal KPI (`progress.kpi`, `uv run python -m steady_api.progress --days 7`, counts only): of the people with
  enough data for a fair comparison in the period, the share with a supported improvement; also how many people
  checked had enough data (coverage) and how many wins safety blocked. It describes people's numbers, not that the
  app caused them.

### G-44 · View-only sharing and the admin page (**Guy's requests, 12 Nov 2026**, implemented-unverified)

Guy asked for a Settings option to let someone (a parent) view his data and insights in the app with no way to change
anything, and for an admin page on the website listing every account, with "view as" that is read-only except for
connecting devices. Neither is in the design; both reuse existing screens and look.

- Server: table `shares` (migration `e6f7a8b9c0d2`), `GET /sharing`, `POST /sharing/invites` (an 8-character code
  valid 7 days, one use), `POST /sharing/accept`, `DELETE /sharing/{id}` (owner removes, or viewer leaves).
- Viewing: requests carry `X-View-As: <owner id>`. The server (`deps.current_user`) answers as the owner only for an
  accepted, unrevoked share and only GET on the data paths (glucose, records, insights, progress, health samples,
  profile, settings, follow-ups); anything else is 403 `view_only`. `/auth/*`, `/sharing*` and `/admin*` are always
  answered as the signed-in account. The app and website hide edit controls too, but the server is what enforces it.
- Admin: `STEADY_ADMIN_EMAILS` (comma separated, in `services/api/.env` on the Mac, never in the repository).
  `GET /admin/users`; an admin may view any account with the same read-only rules, plus any method on
  `/devices/carelink|dexcom|libre` to connect that account's devices. `/auth/me` returns `is_admin` so the website
  shows the Admin page only to admins.
- App: Settings > Sharing (invite, send the code with the system share sheet, remove; enter a code; view). While
  viewing, the tabs show the owner's Overview, Journal and insights with a "view only" bar; logging, editing, the
  companion, health sync and follow-up scheduling are off; the profile tab offers "Back to my own data". A parent
  without a profile of their own can reach it from sign-up ("I have a code to view someone's data").
- Website: Settings has the sharing section and device connections; a "view only" bar while viewing; settings shown
  disabled; export only by the owner; read marks and celebrations are not touched by a viewer.
- No alerts are sent to viewers (said on screen; the sensor maker's follower app is for alarms).

### G-45 · Dexcom and FreeStyle Libre, unofficial (**Guy's decision, 12 Nov 2026**, implemented-unverified)

"לשניהם תעשה כמו שעשינו ל carelink בצורה לא רשמית כרגע רק לצורך הבדיקות". `services/api/steady_api/cgm_share.py`
and `routers/cgm.py`: Dexcom Share (the person's own Dexcom account; regions us, outside the US, Japan; Share must be
on with a follower) and LibreLinkUp (an account the person invited in the Libre app; regional redirect; terms to
accept are reported). Sign-in sealed like CareLink; the worker fetches every 5 minutes; readings saved with source
`dexcom` / `libre`, deduplicated across sources. Screens: app Settings > Devices (two new rows, a screen like
CareLink's), website Settings > Device connections. Tested only against stand-in servers (`test_cgm.py`); never run
against Dexcom or Abbott. Neither maker offers or approves this route and it can break at any time.

### G-15 note · App name

12 Nov 2026: Guy named the app **Stedio** ("תחליף את שם האפליקציה בכל המקומות גם באתר ל Stedio"). Every name people
see changed (texts in all languages, app display name, permission texts, widget and Live Activity, notification
titles, website). Technical identifiers stay as they are (bundle ids `com.fisha.steady.dev`, App Group, Expo slug,
package names, code identifiers), since changing them breaks installed builds and signing.
- First real LibreLinkUp try (Guy, 12 Nov 2026): refused as a wrong email or password although the same details work
  in the LibreLinkUp app. The answer was not logged, and the API returned 401, which the app reads as its own session
  ending, so it signed in again and sent the same sign-in to LibreLinkUp twice. Changed: a refused vendor sign-in is
  422 (`locked` 429 when LibreLinkUp asks to wait), LibreLinkUp's status, message, step and region are logged (never the
  email or password), the request headers follow the maintained nightscout-connect client (`llu.ios`, iPhone user
  agent), and the app's sign-in fields for Dexcom and Libre no longer invite iOS to fill in the password saved for
  Stedio. Waiting on Guy's next try for the logged answer.

### G-46 · Google sign-in, waitlist and email verification (**Guy, 12 Nov 2026**, implemented-unverified)

- Google sign-in: `POST /auth/google` with a Google ID token, checked against Google's keys, issuer, expiry, our OAuth
  client ids (`STEADY_GOOGLE_CLIENT_IDS`) and a verified email. Website: Google's own button (Identity Services,
  `NEXT_PUBLIC_GOOGLE_CLIENT_ID`). App: `@react-native-google-signin/google-signin` (Google's native sheet, no in-app
  web view; `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, needs a new native build). A Google
  sign-in links an existing account with the same email; an unverified one loses its password then.
- Waitlist ("לגבי האתר… הרשמה לרשימת המתנה"): a new account waits (`users.approved_at`, 403 `waitlisted` on the data
  paths) until an admin approves it on the website's Admin page (`POST /admin/users/{id}/approve`), which emails the
  person when an SMTP sender is set; otherwise the page says no email was sent. Applies to accounts made in the app
  too, so the waitlist cannot be skipped. Existing accounts were approved by migration `f7a8b9c0d1e3`.
- Email sign-up: needs a verification code by email (`/auth/verify/send`, `/auth/verify`, 6 digits, 30 minutes, 5
  tries). Guy chose Google only for now, so email sign-up is closed (`GET /auth/options`, 503 `email_sign_up_closed`)
  until an SMTP sender is set. The website offers only Google for new people; existing accounts sign in as before.
- App account screens (Guy, 12 Nov 2026: "תכין את החיבוריות עם שם משתמש וסיסמה / גוגל באפליקציה"): Sign in offers
  Google (when the build has the native module and client ids) and email with password. Create account asks
  `/auth/options`: while email sign-up is closed it shows Google and the existing `onb.a_e_closed` note instead of the
  email form. The design's Apple button is not shown, because Apple sign-in has no provider yet.

### G-47 · Same meal from the app and the pump; repeated CareLink events (**Guy, 12 Nov 2026**, implemented-unverified)

Guy logged a meal in the app (estimate 55 g) and entered 40 g on the pump; the journal showed the pump's meal and
bolus twice each, and the meal as two meals.

- Repeated events: CareLink sends the same pump marker again with its time 1 s or more later on later syncs, so the
  time-based key let each copy in. An event of the same kind and amount within 90 s of one already kept (deleted ones
  included) is now the same event. Migration `a8c9d0e1f2b4` soft-deletes the copies already saved, keeping the first.
- Same meal: a CareLink meal entry from 45 min after to 20 min before a meal logged in the app is linked to it
  (`records.same_as`, nearest one). The journal shows one meal with both amounts and glucose at the meal and two hours
  later (or the time it will be shown); summaries, insights, routines and the companion count it once. The person can
  mark it "separate" or, on an unlinked pump meal near an app meal, "same meal" (the design's duplicate card, JRN-02);
  a link they set or removed is never changed automatically. `PUT /records/{id}/same-as`.
- Different carbs (product rule, for review): the pump's carbs differ from the app's estimate when they are at least
  10 g and 20 % apart. The meal then carries a note that it may be worth checking the carb count and that insulin amounts
  are for the care team. After three such meals in 14 days an insight "Fewer (more) carbs on the pump than estimated"
  shows glucose at those meals and two hours later, with the carbs and care-team advice. No dose or amount is suggested.
- The website shows such a meal once (the pump's copy is left out); it does not show the two amounts yet.

### G-48 · Settings that come from the pump are not edited in Stedio (**Guy, 12 Nov 2026**, implemented-unverified)

Guy asked whether the range, the insulin-to-carb ratio and other settings could be taken from the pump instead of typed,
and: "אם הוא כבר נלקח ואם עוד מידע שיש בהגדרות נלקח, אז צריך לא לתת למשתמש לערוך הגדרה שמגיעה ממשאבה או ממכשיר טיפולי."

- What CareLink gives (field names checked on the Mac, 12 Nov 2026): the pump's low and high alert limits, the
  time-in-range setting of the CareLink account (`tirSettings`), the maximum bolus and maximum automatic basal.
  It does not give the insulin-to-carb ratio, the correction factor (sensitivity), the SmartGuard target, active
  insulin time or the basal schedule, so those stay typed by the person.
- Target range: while the connected equipment gives one (the pump's alert limits, else CareLink's time-in-range
  setting, as before), it is the range used everywhere (insights, the day by hour, progress, the companion's context,
  time in range) and wins over a typed one. `GET /profile` returns it as `device_target`; the app's Treatment
  settings, the setup's ratios question and the website's settings show it with its source and no fields or Edit
  button. `PUT /profile` keeps the typed target as it was while the equipment gives one. Disconnecting the equipment
  brings the typed range back.
- The maximum bolus and maximum automatic basal have no place in the design's settings, so they are not shown (no new
  screen without approval).


### G-49 · A rolling 24-hour period; Google picture; companion picture in the header (**Guy, 12 Nov 2026**, implemented-unverified)

- Guy's pump showed 72% in range while the app showed 83%: the pump counts the rolling last 24 hours and the app's
  "Day" counted since midnight (same readings, same 70-180 range). At Guy's ask the Overview's periods are now
  24 hours, Day, Week, 2 weeks and Month in the app. "24 hours" is the rolling day ending now, drawn on the day graph;
  Day stays the calendar day. The website's Overview gains "24 hours" beside 14/30/90 days; it shows the figures for
  that window and leaves out the per-day bars (one rolling day has nothing to compare).
- An account that signs in with Google keeps the Google profile picture (`users.avatar_url`, migration `c2d3e4f5a6b8`,
  renewed at each Google sign-in, only https on googleusercontent.com). The app's Profile account card and the
  website's account box show it instead of the person icon. An account signed in before this shows it after its next
  Google sign-in.
- The companion screen's header shows the companion picture chosen in onboarding in place of the green dot, and the
  "AI companion" line under the name is gone at Guy's ask. Brief §4 (do not imply a human): screen readers still hear
  "AI companion" with the name, and the welcome screen states it in full (`onb.w_ai`).

### G-50 · "Update available" in the app (**Guy, 12 Nov 2026**, implemented-unverified)

Guy asked for the app to say when there is an update and offer a button, and approved a new iPhone build for it.
Not in the design; built as a banner over the top of any screen (the existing Banner component) with two buttons.
- A JS update published with `eas update` to the build's channel ("testers", "preview", "production"; set in
  `eas.json`) is offered as "Update available" / "Update now": it downloads and restarts the app. `runtimeVersion` uses
  the fingerprint policy, so an update never reaches a build whose native code differs. The app checks at launch and
  when it comes back to the front (at most every 30 minutes) and never downloads without the button.
- A newer native build is offered as "New version to install" with the install link from `GET /app/version`
  (`STEADY_APP_INSTALL_URL` in deploy/fly/api/fly.toml, https://stedio.io/install/index.html; a *.fly.dev address is
  never handed out, PM-659). The build number comes from `install/latest.json`, which
  `stedio-fly deploy-web` publishes with each new IPA (PM-217, 18 Nov 2026); `STEADY_APP_LATEST_BUILD` is the fallback.
- "Not now" hides it until the next check. Development builds (code from Metro) and the web show nothing.
- Publishing: `eas update` does not apply a build profile's `env` from `eas.json`; it bundles only the EAS environment
  named by `--environment` (plus local `.env`). Every `EXPO_PUBLIC_*` the app needs (API address, variant, Google
  client ids) must live in the EAS "preview" environment, or the update ships without a server (it happened on 12 Nov
  2026: the first two updates had no API address). The runtime is the app version (0.2.0); raise it with any native
  change.

### G-51 · Journal: one row per moment for pump events (**Guy, 12 Nov 2026**, implemented-unverified)

Guy: "כשיש בסורס הזנה של פחמימות זה צריך ... להספר כשורה אחת שיש בה אינסולין גלוקוז וארוחה". The board shows one row
per event. Now a pump meal joins the pump bolus within 5 minutes of it, and pump insulin (with its meal) joins the
CareLink sensor reading within 2.5 minutes, shown as extra lines in that row with their own icons; the row's icon is
meal, then insulin. The row appears under the glucose, insulin and meal filters. Its detail lists the merged events,
each opening on its own (edit, delete and hide stay per event). Entries the person typed keep their own rows. Pump
insulin also says how the pump gave it (CareLink activationType: automatic correction, bolus, manual bolus).
`mergeMoments` in `features/journal/model.ts`, tests in `test/journal.test.ts`.

### G-52 · Diabetes type 2, "no insulin", connections that fit the devices (**Guy, 12 Nov 2026**, implemented-unverified)

Guy: type should be type 1, type 2 and other; without type 1 the insulin topics may not apply; choosing MiniMed should
offer only CareLink among the data connections; the sensor is "FreeStyle Libre" without a generation number. Done:
the type step offers type 1, type 2, another type (an earlier "not sure" answer stays valid); the treatment step has
"I don't use insulin", which skips the insulin, pump and ratio steps; the app's Devices list offers CareLink for
MiniMed or Guardian, Dexcom Share for Dexcom, LibreLinkUp for FreeStyle Libre, all of them when no known device was
given, and always keeps a connection already made; the companion is told type 2 and not to assume insulin. Open,
waiting on Guy: questions specific to type 2 (medicines, for example) and extra profile topics (nutrition, fitness).

### G-53 · Lifestyle and medicine questions in the profile (**Guy, 12 Nov 2026**, implemented-unverified)

Guy chose "everything as recommended" on 12 Nov 2026. Three optional onboarding steps that are not on the board, all
skippable and with nothing preselected: `meds` (diabetes medicines other than insulin and how often glucose is
checked, shown only when the type is not type 1), `food` (eating style, sensitivities including celiac, protein
target) and `fitness` (kinds of training, usual times, goal). The routine step adds shift work and whether to take a
menstrual cycle into account. Review, the app's Diabetes profile and the website profile editor show and edit them.
The companion is told the answers as short facts (never advice on medicines). Insights that use them (late rise after
protein or fat, glucose around training) are a next step and need meal macros or workout data per kind.

### G-54 · Insights from protein, fat and workout kind (**Guy, 12 Nov 2026**, implemented-unverified)

Guy asked for the insights that use the new profile topics. Meals now store protein and fat (per food and in total,
the total only when every food has a value) from the photo or description analysis (the model now estimates protein
and fat per 100 g) and from USDA search (nutrients 203 and 204); nothing is shown on the meal screens. Two findings:
`late_rise`, the person's richer half of meals by protein plus fat against the other half, glucose change from two to
four hours after eating, shown when the richer meals rise at least 20 mg/dL more (a product rule) and still rise,
meals followed by another within four hours left out, at least 3 meals each; `workout`, per kind of activity done at
least 3 times in 14 days (logged or from Apple Health), the median at the start and an hour after it ended. Both point
to the care team; no amounts. Only meals logged after this update have protein and fat; pump meals never do.

### G-55 · The app itself as the website's personal area (**Guy, 12 Nov 2026**, implemented-unverified)

Guy asked for the personal area on the website to look exactly like the app, responsive, and chose the app itself
over a copy. The app's web build is exported with `EXPO_BASE_URL=/app` (`pnpm --filter ./apps/mobile export:website`,
into `apps/web/public/app`, before `next build`) and the website serves it at `/app` (route handler for `/app`,
fallback rewrite for deeper paths). The website's sign-in buttons open `/app`; the Next.js dashboard stays for the
admin pages. In a window at least 900 px wide the tabs become a side bar and the app sits in a centred frame (1120 px;
screens other than the tabs 720 px). Sign-in uses Google's own button (Google Identity Services, the website's web
client id). In the browser only the sign-in and whose shared data is viewed are kept in localStorage (health data
stays in memory). Things that live on the phone say "On your phone": Apple Health or Health Connect, and notification
permission; insight push settings are on the server and can be changed from the browser.

### G-56 · A time of day usually in range hides a first impression the other way (**Guy, 12 Nov 2026**, implemented-unverified)

Guy saw "usually in range at night" (11 of 15 days) beside "above your range at night" (a first impression, 4 of 15).
When a time of day has the "usually in range" finding, a first-impression above or below observation for that time of
day is not listed. A recurring one (at least 3 days and half of the days) is always listed.

### G-57 · Pump alerts in the journal (**Guy, 12 Nov 2026**, implemented-unverified)

Guy asked for every alert and message the devices give in the journal, with its own filter, in the interface
language. The pump's alerts and messages (CareLink notification history, kept in `device_events` since 11 Nov) are
listed by `GET /devices/events` with a named kind (`steady_api/alerts.py`: 44 kinds covering every code in
carelink_messages.json except the pump's own "unknown" and "new notification" messages, which show as "Pump
message"). The journal shows each as its own row with a bell icon, under a new "Alerts" filter; the name is the pump's
own event, never advice. LibreLinkUp's logbook carries no alarm fields (field inspection, 12 Nov 2026) and Dexcom Share
gives readings only, so only pump alerts appear for now. The website's old dashboard timeline (admin view) does not show
them; the personal area is the app itself (G-55).

### G-58 · Set and sensor changes (**Guy, 12 Nov 2026**, implemented-unverified)

Guy asked for insights on how often the pump set and the sensor are changed, a reminder when the device's days have
passed, and sensors that don't last their rated time. Sources: CareLink's 30-day history marks set change days
(`Agg1d[].setChange` "YES", day only), kept as `device_events` code `set_change`; LibreLinkUp's `sensor.a` (start, epoch
seconds), kept as `sensor_start`; CareLink's "sensor connected" messages (797/798) mark a new Medtronic sensor. Both show
in the journal under Alerts ("Infusion set changed", "New sensor started"). Findings (only to clients sending
`kinds=3`): `set_interval` (median days between at least three set changes in 90 days), `set_overdue` (the last change a
whole day past the set's rated days, only when the person chose the set kind in Treatment settings for a MiniMed pump),
`sensor_short` (at least two sensors that lasted more than a day less than the model's rated days). Rated days from the
makers' pages, fetched 12 Nov 2026: Guardian 4 up to 7 days and Extended set up to 7 days, other current sets up to 3
days (medtronic.com MiniMed 780G page, minimed.com Extended set page); Dexcom G7 10 days plus a 12-hour grace period
(dexcom.com); FreeStyle Libre 3 14 days (stated on Dexcom's comparison page; Abbott's page states 15 days for Libre 3
Plus). Simplera and Libre 2 are not listed until confirmed. The 1-day slack is a product rule. Needs clinical review.

### G-59 · Pump status and the pump's active insulin (**Guy, 12 Nov 2026**, implemented-unverified)

From Guy's ask that every piece of device data gets a place (inventory items 2 and 3). Devices > CareLink shows a
"Pump status" card from the last CareLink poll: active insulin, reservoir (units and percent), pump battery, sensor
time left (`sensorDurationHours`, read as time left: confirmed on Guy's pump on 13 Nov 2026, two polls an hour apart counted
down by the elapsed hour), transmitter battery, SmartGuard on / Safe Basal / manual (`therapyAlgorithmState.autoModeShieldState`), and
plain notes for paused delivery, phone or sensor out of range and six known sensor states. Values outside a plausible
range are dropped. After 15 minutes without a new poll the values turn grey with "not live". The companion screen
shows the pump's active insulin under the latest reading, labelled "from the pump at HH:MM", only while the poll is
fresh and never while viewing someone else's data. Read-only, no advice. Not in the design: card layout follows the
existing CareLink notes card.

### G-60 · The pump's daily totals in Overview (**Guy, 12 Nov 2026**, implemented-unverified)

Inventory item 4. A "From the pump" card under the period summary for a week, two weeks, a month or a past day:
average total insulin per day (`Agg1d[].tdd`), share of the day in SmartGuard (`autoMode`, minutes), SmartGuard exits
(`autoModeExit`, count) and sensor wear (`sensorUsage`, minutes), over the whole days of the period that CareLink's
30-day history covers; the day in progress and the rolling 24 hours are left out. Units checked on Guy's account on
12 Nov 2026 by field ranges only (tdd 0-100 with decimals, durations 0-1440, exits 0-100). Not shown while viewing
someone else's data. Automatic insulin per day (AUTO_BASAL_DELIVERY markers) is not built: display/message gives only
the last day, so it would need storing every poll.

### G-61 · Progress against a baseline, typical day, learning data and the insight ranker (**Guy, 13 Nov 2026**, implemented-unverified)

The design rules are in `docs/ml-ranker.md`. The product rules below are not clinical:
- The baseline is the first 14 days with 70 % coverage.
- A week needs 70 % coverage and 5 days.
- A change is sustained only after 3 such weeks after the baseline, with time in range at least 5 points above the
  baseline and time below range at most 1 point above it.
- A typical day needs 5 days, and an hour needs 3 days.
- Readings 30 s apart are duplicates, and a reading covers at most 1.2 times its sensor's interval.

The consensus thresholds (70-180, 54, 250, 14 days, 70 %) come from Battelino 2019. Not in the design boards, and
added at Guy's request: two Overview cards for week, 2 weeks and month, using the existing card, legend and note
styles, with no score. The design has no "I'll try this" confirmation on an insight, so the only action recorded is
talking it over with the companion. A design for an explicit action would make the learning data better.

### G-62 · Personal interpretation, prediabetes, goals, gradual profile and transparency (**Guy, 13 Nov 2026**, implemented-unverified)

Guy's 8-item batch of 13 Nov 2026, plus two small asks the same morning. None of it is in the design boards; every
screen reuses existing cards, chips, banners and sheets.
- Text model: `gpt-6.1-sol` on the Responses API (chat, tools, JSON schema, food photos). Voice is unchanged.
- Personal reading of an insight ("Read my records"): the model may use tools (the insight, the profile, glucose by
  part of day, records around it) and must answer in facts with cited evidence, possibilities with how to check them,
  what is missing, and one question. The server drops facts without seen evidence, causal wording and dose wording.
  Cached per person, insight, day and language. Metrics, permissions and safety checks stay in code.
- "Why am I seeing this?" on every insight: the data kinds it rests on, the period, whether the range is the person's
  or the device's, which goals it speaks to, and fixes (records, range, goals, log more).
- Diabetes type: type 1, type 2, prediabetes, other, not sure; no preselected type for a new person. Nothing is
  inferred from readings, and type 1 targets are not applied to prediabetes.
- Goals ("what should we help with" and "what is hardest day to day"), multiple choice with skip and "other";
  fitness goals became a list ("none" alone). Goals order insights and hold back non-goal pushes (device and low
  alerts always go out).
- Food: allergies, celiac, intolerances and preferences apart; optional protein target the person enters with unit,
  who set it and date. A 7-day food card separates weighed from estimated and full days from partial ones.
- Medicines and care-team limits for every type, type 1 included. Activity has an optional "how it felt"; similar
  workouts (same type, similar length, 90 days, at least 3) show feelings and glucose medians with no cause claimed.
- Without a sensor: habits and lab or clinic results with date and source; no CGM metric from single readings.
- Onboarding asks only what is needed to start; diagnosis, body, meds, history, routine, food and fitness are asked
  later (the companion asks at most once a week per topic, three times in all). The companion proposes a profile
  update only for a lasting change, on a confirm card. Every profile change keeps source, date and before/after
  (Settings › Diabetes profile › Change history).
- Profile: a banner at the top lists unanswered profile questions with "Complete now" and "Close"; once closed it
  never shows again (kept with the profile as `dismissed`, so the website follows).
- Small win card: confetti keeps drifting inside the card while celebrations are on; with reduce motion the pieces
  stand still.

### G-63 · Icon quick actions, home screen widgets, app lock and Sign in with Apple (**Guy, 13 Nov 2026**, implemented-unverified)

Not in the boards; Guy asked for each.
- Long press on the app icon: the first four entries of the + menu (glucose, meal photo, meal, insulin), through
  `expo-quick-actions`; none while viewing someone else's data.
- Home screen widgets: three widgets in the gallery, "Latest reading", "Today in range" and "Usual at this hour",
  each small, medium and large. Medium adds one other item beside the chosen one, large adds both. A reading older
  than 15 minutes turns grey with "not current". Names in the gallery follow the app language (Localizable.strings
  in the widget target). The small size is what CarPlay (iOS 26) shows. The first build used one widget with an edit
  menu; Guy saw only one widget, so it became three.
- Face ID / Touch ID lock: off by default, turned on in Privacy (asks once to confirm). Covers the app at start, in
  the app switcher and after more than 30 seconds away; the phone passcode is the fallback. Known gap: a screen
  presented over the tabs (a sheet or the meal flow) is not covered by the lock view.
- Sign in with Apple on iPhone (`POST /auth/apple`), linked to an existing account by the Apple-verified email like
  Google; a private relay email is kept as given. Shown on sign-in and create-account where the device offers it.
- Not done: Android widgets (no Android build yet), a watch face complication (needs a watchOS app).

### G-64 · Quiet voice call, orb moods, steadier sound, pump alert pushes (**Guy, 13 Nov 2026**, implemented-unverified)

- Voice conversation: no captions under the orb during a call; the conversation is in text mode. "Always show captions"
  (Accessibility) now defaults to off and brings them back.
- Orb face in conversation: larger eyes and mouth; a smile while the latest reading (under 20 minutes old) is in range,
  a frown with raised brows while it is above range, a wink every 7-15 seconds unless sad; speaking keeps the moving
  mouth. Calm (small smile) otherwise, including below range. With reduced motion nothing moves.
- Sound gaps: the server log showed two playback gaps in every answer of several sentences (`phone_underruns=2`). The
  phone and the browser now start each run of audio 0.5 s after it arrives and lengthen that by 0.3 s (up to 1.5 s)
  after any gap. First-reply latency also rose over one call (2.2 s to 12.6 s); not yet explained.
- Notifications: "Pump alerts" lists low, high, falling fast, rising fast, reservoir, battery, sensor and insulin
  delivery, each off until chosen, shown while CareLink is connected. Only the pump's own alerts are pushed (no
  thresholds of ours), one push per sync naming the kinds, alerts older than 30 minutes go only to the journal, and
  the note says they can be minutes late and the pump stays the alarm. Server: `user_settings.device_alert_push`,
  migration c3d4e5f6a7b1, `device_push.py`.

### G-65 · Tandem Source, and Dexcom stays on Share (**Guy, 13 Nov 2026**, implemented-unverified)

"לגבי אינטגרציות אנחנו צריכים אחת עם dexcom ואחת עם tandem diabetes", and if the makers' own access is not real
time or every 5 minutes, learn from public repositories.

- **Reading only, always** (Guy, 13 Nov 2026: "הכי חשוב אם מישהי מהם מאשרת לתת דרכה בולוסים אנחנו לא נבצע את זה
  ונשתמש רק בקריאה בלבד"). No device connection ever sends anything to a pump or makes a request that changes data
  at the maker, even if a maker offers it. `tests/test_tandem.py` checks that the only non-GET calls to Tandem are
  the sign-in and the token.
- Dexcom: the official developer API (developer.dexcom.com, v3) delivers readings one hour late in the US and three
  hours late elsewhere, Israel included. Dexcom Share (G-45) reads every 5 minutes, so it stays the Dexcom connection
  and the official API is not built.
- Tandem: no public access. `steady_api/tandem.py` follows the open-source tconnectsync (MIT, read October 2026)
  against Tandem Source: email and password, OpenID Connect with PKCE for Tandem Source's web client (regions us and
  eu), `bff/pumper` for the pumps and settings, `bff/pump-logs` for the history log. Data reaches Tandem Source only
  when Tandem's phone app uploads (Tandem states no interval), so it is not real time; with a Dexcom sensor on the
  pump, glucose also comes live through Share and duplicates are dropped (`dedupe.py`).
- Kept: sensor readings through the pump (G6, G7, Libre 2/3; source `tandem`), boluses (Control-IQ automatic
  corrections marked "auto correction") and carbs entered on the pump as records (linked to the person's own meal like
  CareLink's, G-47), cannula fill as a set change (G-58), cartridge fill (new alert kind `cartridge_changed`), sensor
  session starts, alarms, alerts, malfunctions, CGM alerts and suspend/resume as device events with named kinds
  (`alerts.py` TANDEM table; an id not listed is "Pump message").
- Read-only settings (G-48): the pump's CGM alert limits (else the Tandem Source range) become the target range; the
  carb ratios by time and the correction factor (one factor when the pump has one for the whole day) of the active
  profile are shown in Treatment settings, onboarding and the website and cannot be edited there
  (`ProfileOut.device_ratios`; the server keeps the typed values). The device screen shows the pump model and its last
  upload. Basal, target BG, insulin duration and max bolus are read and kept on the link but not shown yet.
- Sign-in renewal: Tandem's refresh token when it gives one (no password sent), else a new sign-in at most twice an
  hour per link (G-45 rule). A refused sign-in is 422 and forgotten. First sync reads four weeks, then a week about
  daily and two days every 5 minutes.
- Screens: app Settings > Devices row "Tandem · Tandem Source" (Settings > Devices lists every connection Stedio has, CareLink, Dexcom, Libre and Tandem, whatever pump and sensor the profile names; Guy, 13 Nov 2026), the same
  screen as Dexcom and Libre with a region choice; website Settings > Device connections. Tandem Mobi is in the pump
  lists of onboarding, Treatment settings and the website profile (Guy approved, 13 Nov 2026; id `tandemMobi`).
- Not verified against Tandem: tested only with a stand-in server. Nobody has a Tandem account for a real try yet.


### G-66 · Writing glucose, insulin and meals to Apple Health and Health Connect (**Guy, 13 Nov 2026**, implemented-unverified)

"האם האפליקציה שלנו יכולה לעדכן את apple health באינסולין וגלוקוז?", then "כן אפשר לבנות. השאלה אם נדע לא לקחת את
המידע שכתבנו חזרה לתוך האפליקציה ולייצר כפילות?", and meals too; "כל מה שאני אומר פה על אפל תקף גם לאנדרואיד".

- **Off until the person turns it on**: a switch "Write to Apple Health / Health Connect" on the store's device screen
  (SET-05, not in the design), shown while connected. Turning it on asks the store for write permission; off stops
  writing and leaves what was written (the person removes it in the Health app). Disconnecting turns it off.
- **What is written** (`apps/mobile/src/features/health/writePlan.ts`): glucose from CareLink, Tandem and what was
  logged in Stedio (manual, voice; marked as user entered); insulin from the same sources as basal or bolus (pump and
  auto-correction boluses are boluses; a dose without a reason or with "not sure" is not written, Stedio doesn't
  guess); meals with carbs, protein and fat when known and the item names. Never written: Dexcom and Libre readings
  (their apps write them, some hours late), anything Stedio read from the store, hidden records, a pump meal linked to
  a logged meal (G-47). A measurement another app already wrote within a few minutes (sensor: any value; meter, dose
  and meal: the same value) is skipped. Health Connect has no insulin type, so Android writes glucose and meals.
- **No copies either way**: each written sample carries Stedio's sync id (`stedio:<kind>:<record id>`) and the record's
  revision (iPhone: metadata `StedioSyncId`/`StedioSyncVersion`; Android: client record id and version). Reading
  leaves out everything with that id or from Stedio's own app id, so nothing written ever comes back in. Each write run
  reads Stedio's own samples in the window and adds only what is missing, replaces a record whose revision changed
  (old copy removed first) and removes samples of records deleted or hidden; a second run with nothing changed writes
  nothing. Runs with each health sync: the first covers 7 days, then from a day before the last run, and every 6 hours
  the whole week again (edits and deletions of older records; a change to a record older than a week is not carried).
  Sync ids carry a one-way tag of the account (`stedio:<tag>:<kind>:<id>`), so a second account on the same phone never
  removes the first one's samples. An iPhone meal written with a part missing (protein or fat refused) is written again.
- Never while viewing someone else's data (G-44).
- Native change: write usage text (iOS) and `WRITE_BLOOD_GLUCOSE`, `WRITE_NUTRITION` (Android); app version 0.3.0 so
  the update never reaches a 0.2.0 build. Needs a new testers build.

### G-67 · Steps and active energy as a routine, and personal bests (**Guy, 13 Nov 2026**, implemented-unverified)

"אני רוצה גם להציג שגרות שקשורות בצעדים ובשריפת כלוריות מאפל health וגם להחמיא למשתמש שהוא מגיע לשיאים חדשים",
the same for Health Connect.

- Routine screen (RTN-01, not in the design): a card "Steps and active energy" under "What I've learned", only when
  the store sent steps or active energy. Per type: a usual day (median of the last 14 full days, needs 5 days with data,
  explained as a median on the card), weekdays against the weekend (each needs 2 days; Friday-Saturday weekend in
  Israel and other Fri-Sat time zones, else Saturday-Sunday), the part of the day with most of it (median per part),
  the best day of the last year and today so far. Fewer days: "Not enough data yet: N of 5 days".
  API `GET /health-data/activity` (`steady_api/activity.py`).
- Personal bests (small wins, G-43): the daily check adds `steps_best` / `energy_best` when the day's total is above
  every earlier day of the last year, after at least 14 earlier days with data (a tie is not a best). Significant, so
  confetti once and the generic "Something went well" push under the insight push policy. Not withdrawn by a glucose
  correction. Only clients sending `GET /progress?kinds=2` get them (the app does; the website not yet).
- Counting: the iPhone and the watch store the same walk separately, so a day's (or part's) total is the largest
  per-source total, not the sum. The same rule now also applies to the steps in the activity finding and in the
  companion's context (they used to add both).
- Descriptive only: the person's own values; no step goal or target.


### G-68 · The companion orb becomes a character: idle life, costumes and accessories (**Guy, 13 Nov 2026**, implemented-unverified)

"העיגול הירוק, הוא ממש צריך להיות דמות.. בזמן שהוא לא בשימוש (אין שיחה) הוא צריך לקפוץ, להשתעמם, להפוך פתאום למזרק,
פתאום למשאבת אינסולין, פתאום לבקבוק אינסולין… בפרופיל בתוך התפריט של stedio יהיה אפשר להלביש עליו אקססוריז במקום
הבחירת מראה, נגיד אפשר לשים לו כובע מצחיק, שפם, משקפיים וכו".

- **A face in every state** (the conversation face of 13 Nov, now also idle, muted, reconnecting; sleepy eyes when
  voice is unavailable). Smoke stays for conversations only.
- **Idle life** (`apps/mobile/src/components/character/catalog.ts`, `VoiceOrb.tsx`): a gesture every 3.5 to 8.5 s:
  hop, a jump with a somersault, a puff, a tilt, looking around; after a while without a conversation it gets bored
  (eyelids droop, it sinks, yawns, a few "z"). Now and then it poofs into a costume for about 2.5 s: syringe, insulin
  pump, insulin vial, insulin pen, juice box, never the same twice in a row. With a sad face (high reading) only small
  gestures. Nothing with reduced motion. Decorative only; it stands for no app work.
- **Accessories** in Profile > Companion instead of the look picker: hat (party, top hat, cap, beanie, crown), glasses
  (round, shades, hearts), mustache (classic, curly, bushy), extras (bow tie, scarf), one per slot, with a live preview
  that hops when something is put on. Saved with the profile as `companion.accessories` (the API keeps `companion` as
  a free object, so no API change); unknown ids are dropped on load. The companion header shows the character wearing
  them instead of the onboarding avatar.
- Not in the design boards. Onboarding ONB-16 ("choose a look", the person avatars) is removed (Guy, 13 Nov 2026:
  "כן"); a draft saved on it resumes at the voice step. The website profile has the same accessory choices as chips.
- 13 Nov 2026 launch crash on the 0.2.0 update: a plain helper function called from two animated styles threw on the
  UI thread (the web preview runs worklets on the JS thread, so it passed there). Fixed by inlining; every worklet in
  VoiceOrb now captures only values and shared values (checked in the Reanimated babel output). Rule: no plain
  function calls inside `useAnimatedStyle`; check a native Release run, not only the web preview, before an update.
- JS only, so it also ships to 0.2.0 builds as an update. Checked in the web preview (day, night, Hebrew); not yet
  seen on a phone.
- **The body follows the reading** (Guy, 13 Nov 2026: "שהכדור יזיע אם הסוכר מתחת לטווח כמו זיעה קרה ורעידות… מעל
  הטווח הוא יזיע מחום יהיה קצת אדמדם ככל שהסוכר עולה… בטווח… להוציא יד ולעשות like"), `character/Feel.tsx`,
  `bodyFeel` in `catalog.ts`. Below the person's range: cold sweat drops, a bluish chill and short shivers. Above it:
  hot sweat, blushing cheeks and a red flush rising from the chin. In range: a white-gloved thumbs-up from the side now
  and then while idle (never two close together). The side comes only from the person's own range; the strength only
  scales the drawing from the range edge to the sensor's display limits (40, 400 mg/dL) and is not a clinical
  threshold. A reading fades out between 10 and 20 minutes old and nothing shows after that. The face frowns below as
  well as above the range now. Out of range no costumes or jumps. Reduced motion: drops and colour stay, no motion.
  Checked in the web preview and the worklet closures; not yet seen on a phone. All states are in /dev/character.
- **Character moments** (Guy, 13 Nov 2026: "את כולם"), all in the web preview and `/dev/character`, not yet on a phone:
  eyes follow the trend arrow of a fresh reading; a somersault with a thumbs-up when a reading comes back in range
  after a low; a nap in a nightcap during the person's own sleep time from Routine (never without those times) and a
  startled wake on a low; chewing after a meal logged in the last hour and licking its lips when carbs were counted; a
  sweatband and heavy breathing after a workout that ended in the last 90 minutes; a new set, cartridge or sensor held
  up (last two hours, own data only); a menorah crown on Hanukkah (dates listed 2026-2030); a hug over the
  conversation when the reply carries `flags.support` (API tool `show_support`, no migration). Each recent thing plays
  once per app run, only the newest. Reactions are drawn in `character/Reactions.tsx` and `Hug.tsx`, never in
  ACCESSORIES. Sunglasses in hot weather came with the weather feature (13 Nov 2026, `weatherWear` in `character/catalog.ts`).


### G-69 · Apple Fitness and Health Connect activity: exercise minutes, stood hours, workouts, lows after workouts (**Guy, 13 Nov 2026**, implemented-unverified)

"אני חושב שצריך לחבר את ה fitness app של אפל ו Google health".

- Read (no native change): on iPhone, Apple's exercise minutes (`HKQuantityTypeIdentifierAppleExerciseTime`) and
  stand hours (`HKCategoryTypeIdentifierAppleStandHour`, sent as 1 stood / 0 not) join the types already read (steps,
  active energy, workouts). The Fitness app's ring goals (activity summaries) are not read. On Android, Health Connect
  has no exercise-minute or stand type: exercise sessions (already read, written there by Fitbit, Google Fit, Samsung
  Health and others), steps and active calories are what it has. HealthKit read types are asked for at run time and the
  Android `READ_EXERCISE` permission was already declared, so this needs no new build by itself (the app asks for the
  new iPhone types the next time it requests access).
- Routine card (RTN-01, renamed "Activity and fitness"): exercise minutes and stood hours with the same usual day,
  weekdays/weekend, part of day, best day and today as steps (G-67). Exercise minutes of a day are Apple's count or the
  minutes of that day's workouts, the larger, never both added (Android has only workouts). A workouts block: how many
  in the last 28 full days, the person's three most common kinds, the part of the day when it is most of them (needs 4
  workouts), and a usual (median) length. `GET /health-data/activity?kinds=2`; without `kinds=2` the answer is as before.
- Glucose context: the existing "glucose around a workout" insight (G-54) now also counts workouts followed by a
  reading below the person's own range low within 12 hours of the end, the night after included (field `lows`, older
  clients ignore it). Half or more of them is a "watch" insight with the existing "talk to your care team" advice; no
  dose or food advice. 12 hours is a product window, not a clinical threshold. The companion's context says the same.
- No personal bests for exercise minutes or stood hours yet (only steps and active energy, G-67).


### G-70 · Companion unlocks: new accessories open over time for habits (**Guy, 13 Nov 2026**, implemented-unverified)
Guy (13 Nov 2026): "the new accessory that unlocked... it could be cool to bring in some gamification, so each time
something new comes in". No design board; built in the existing picker, card and dialog looks.
- 18 new accessories (hats: chef, flowers, cowboy, wizard, viking, graduate, pirate; glasses: stars, aviators,
  monocle, pixel; mustaches: swirl, pencil, walrus; extras: medal, tie, lei, headphones). Today's 13 accessories are
  starter items, open for everyone: nothing that existed is taken away.
- Rules (`services/api/steady_api/rewards.py`, product rules, not clinical targets): habits and time together only:
  messages to the companion, meals the person logged (not a device's carb entries), the best run of days with any
  check-in (logging or talking), workouts, small wins (G-43, already measured against the person's own past), days
  with a sensor on (readings in 18+ hours of the day) and days since joining. No glucose value, range or reading is a
  goal. Paced from 1 message and 5 meals up to 100 meals and a 30-day run.
- Nothing is lost: an unlock is kept for good (no withdrawal), a broken run costs nothing (best run counts), no
  countdowns, no pushes.
- Checked by the worker every 5 minutes for people active in the last 2 days, and on `GET /rewards`. Seen and
  celebrated are kept once on the server for the app and the website (`POST /rewards/state`). Viewers (G-44) can read
  `/rewards` and change nothing; the app and website show them no celebration.
- App: Profile › Companion shows "Next up" (the locked item closest to opening), locked
  tiles dimmed with a lock and their count ("3 of 5"); tapping one shows what opens it. A dot marks items new since the
  last visit. On the Overview, a dialog "Something new unlocked!" with the character wearing it, why it opened, "Put it
  on", "Open the wardrobe" (several) and "Later"; confetti only with celebrations on and reduce motion off. Without an
  answer from the server the new items are hidden from the picker (never shown as fake locked).
- Website: an "unlocked" card with confetti on Insights, and locked items with their hint in the profile editor.
- 14 Nov 2026 (Guy): at most one new item a local day, even when more are earned (a long history opens them one by one,
  in catalog order); no counts anywhere ("x of 31", "3 new things" removed; the dialog says "Something new
  unlocked!"). The companion's name can no longer be changed: the name field is gone from onboarding, Profile ›
  Companion and the website editor; a name already saved stays.
- 22 Nov 2026 (Guy, PM-419): "it can't be that someone just installed the app and already got something in Stedio's
  outfit... it's the sensor that does it, not him". Every rule now counts only what the person did after joining:
  messages, meals they logged, workouts that happened after joining (each once), days they logged or talked (in a row,
  and in all: "days together" no longer means days since joining), and steps or active energy bests on days after
  the joining day. The sensor-days rule is gone (aviators open after 7 days of logging or talking, pixel glasses after
  60), and time-in-range wins no longer open items (they stay as G-43 small wins). G-43 small wins themselves are kept
  only for days (and periods) after the joining day; imported history can be the baseline, never the win. Young mode's
  "move" quest and challenge need an activity that happened that day. Items already opened stay (nothing is lost) and
  keep the reason they opened with.
- Not done: an "unlock" card in the companion carousel (possible through `NowInsights.extra`), titles and colours.

### G-71 · Privacy, terms and accessibility pages (**Guy, 14 Nov 2026**, implemented-unverified)
Guy (14 Nov 2026): "בפוטר יש פרטיות ותנאים, צריך ליצור אותם כעמודים נפרדים ולכתוב את התוכן שם… gdpr, נגישות… ada…
אנחנו לא נותנים הוראות לטיפול, אנחנו מנטור". The Website board has only the footer links, so the pages use the site's
own header, card and type styles.
- `/[locale]/privacy`, `/[locale]/terms`, `/[locale]/accessibility` in all four languages (texts in
  `apps/web/src/legal/texts`, one file per page and language; page chrome strings in the catalog). Contents on the
  side (sticky on wide screens), numbered sections, language switch that stays on the same page.
- Facts come from the code and `docs/release-readiness.md` only. Anything not decided (legal entity, contacts, hosting
  country, backup and log retention, minimum age, governing law, OpenAI DPA) is written as a highlighted placeholder
  `⟦…⟧`; the full list is `docs/legal-open-items.md`. Not legal advice: a lawyer reviews before production.
- Footer: Privacy, Terms, Accessibility (new), Help, Sign in, as a navigation landmark. Home privacy section: a link to
  the full policy.
- Accessibility work found on the way: a not-found page in the visitor's language (the default one had no `lang`, no
  `main`), reduced motion turns off smooth scrolling, the Russian plan switch no longer scrolls sideways at 320 px, and
  the fonts are served by the site (next/font) instead of Google Fonts, so a visit sends nothing to Google (GDPR).
- Not done: the app's Settings › Privacy "Privacy policy" button still says "not available" (it needs the website
  address in the app; JS only); the accessibility statement's dashboard and app checks.

### G-72 · Walking, heart rate and sleep on Overview, and next to glucose (**Guy, 14 Nov 2026**, implemented-unverified)
Guy (14 Nov 2026): "בסקירה צריך להציג גם כמה הלכתי היום, מה הדופק הממוצע ובכללי יש הרבה דברים שאנחנו לוקחים מhealth
אבל לא מציגים תובנות, למשל אם ישנתי טוב או לא טוב, אלה דברים שמשפיעים על הסוכר". No design board: the card uses
Overview's existing card style (as the food and labs cards do) and the insights use the existing insight cards.
- Overview, "Body today" card (day and 24-hour views of today only, never while viewing someone else): steps so far and
  a usual day (median of the last 14 days, at least 5 days), walking and running distance, average heart rate today
  with the lowest and highest, resting heart rate against the usual one, and last night: time asleep, bed and wake
  times, times awake, deep and REM sleep, and shorter / about / longer than the usual night. `GET /health-data/today`.
- "Slept well" is only against the person's own nights: shorter or longer than the median of the last 14 nights by at
  least an hour (product rule). No clinical sleep target is used. An iPhone without a watch gives only time in bed,
  which is shown as that.
- A night belongs to the day of waking (sleep that started from 15:00 the day before). The iPhone and the watch record
  the same night and the same walk: a night and a day's steps come from the one source that saw most of it, never
  added across sources (as G-67).
- Insights (new finding kinds `sleep_glucose`, `steps_glucose`, `rhr_glucose`, only to clients sending `kinds=4`): over
  the last 28 full days, the days are split into the lower and upper half by minutes asleep the night before, steps,
  or resting heart rate, and the mean time in range and the median glucose of each half are shown. After a night,
  glucose counts from waking until midnight (readings in at least 8 different hours); otherwise the whole day (at
  least 12 hours). At least 4 days on each side, and shown only when time in range differs by 5 points or more.
  Product rules. Worded as a pattern in their days, never a cause, a rule or a target; no advice line.
- The companion hears the same patterns, last night's sleep (one source, with their usual night) and the average heart
  rate of the last 24 hours. The older sleep line added the watch's and the iPhone's records together; fixed.
- The website's insights show the same new kinds.

### G-73 · A compliment while moving, activity details in the journal, tiles on Overview (**Guy, 14 Nov 2026**, implemented-unverified)
Guy (14 Nov 2026): "אם יש פעילות גופנית צריך להחמיא תוך כדי הפעילות בטווח של רבע שעה", "גם צריך להיות כתוב ביומן
בתוך הפעילות עוד נתונים אם קיימים", "בסקירה של אימונים או תזונה, עדיף יותר אייקונים פחות טקסט", and the "day complete"
button "אולי גם לא להציע את זה עד שעות הערב". No design boards.
- Compliment (`steady_api/moving.py`): after the phone sends health data, if the person is moving now (at least 5 of
  Apple's exercise minutes in the last 10 minutes, or steps at 100 a minute or more over at least 5 minutes, the
  published moderate-walking cadence, Tudor-Locke et al. 2018), the companion sends one short compliment as a push, with
  its name as the title. One per stretch (none again within 2 hours), at most 3 a day, never in quiet hours (21:00-08:00
  when not set), only while the newest sample is at most 10 minutes old and up to 45 minutes after the stretch began.
  Heart rate alone never counts (stress, heat, illness). Compliment only: no glucose advice, no amounts.
- Timing: the iPhone now asks HealthKit to wake it for exercise minutes and steps as they come. iOS may still deliver
  steps only hourly, and Apple Health is locked while the iPhone is locked, so a compliment within 15 minutes depends on
  the phone being unlocked or the watch syncing; Android's background sync runs about every 30 minutes. Not verified on a
  device.
- Journal: an activity shows what the health app recorded during it, as tiles: distance (the workout's own when the
  watch gave one, else the walking distance in that time), steps, active energy, average and highest heart rate.
  `GET /activity/{id}/details`. Duration stays in the entry's rows.
- Overview: "Body today", "Food" and the journal's activity details are tiles of icon, number and short label. New icons
  (steps, route, moon, flame, egg, scale) in the boards' stroke style.
- Food: the button reads "I've logged all of today", shows from 18:00 (or while marked, to undo), and today joins the
  daily averages only once it is over, so marking it at midday no longer pulls them down.

### G-74 · Food today, a full day read from what the person does, learning status, devices list (**Guy, 14 Nov 2026**, implemented-unverified)
Guy (14 Nov 2026): the meal and its bolus "באותה שורה"; the carbs on Overview "לא מעודכנות... לא מכילות גם את מה שהוזן
באפליקציה"; "הסימון של יום מלא הכרחי? אי אפשר להבין את זה לבד מהפעולות של המשתמש?"; Overview should show the
model's status "אבל לא לקרוא לזה ״מודל״ אולי למידה... מתחמם אם עוד לא עברו 7 ימים"; and Devices should not list the
Guardian and the 780G, which are treatment, not integrations. No design boards.
- Journal: a meal (logged in the app, or its pump copy) and a pump bolus up to 10 minutes from it are one row, with any
  automatic correction at the bolus's moment.
- Food card: today's meals, carbs and protein so far (every meal in the journal, a meal entered in the app and on the
  pump counted once), with the average over fully logged days as a second line when there are any.
- A full day is no longer a button. Once the day is over it reads as fully logged when every carb amount entered on the
  pump that day is matched to a meal logged in the app, and the app has at least two meals 4 hours or more apart; a
  day with one logged meal, or with an unmatched pump entry, stays partial. Product rules. The person's own mark
  (`PUT /nutrition/days/{day}`, kept for an override; no button now) wins either way.
- Learning (`GET /insights/learning`), a quiet line under the insights' heading, never the word "model": warming up
  (no example yet: an insight shown counts as an example after 7 days; days left shown with a bar), learning (examples,
  no model that passed its gate), checking (a model passed its gate and runs in shadow, or the person is not a tester),
  tailored to you (the person's order comes from the model). Hidden when ranking is off.
- Devices & connections lists only data connections (Apple Health / Health Connect, CareLink, Dexcom, LibreLinkUp,
  Tandem). The pump and sensor from the profile stay in the profile.

## Glucose alerts with sound (13 Nov 2026, Guy asked), reworked 16 Nov 2026
Profile › Notifications had a "Glucose alerts with sound" card with no design board. On 16 Nov 2026 Guy asked to fix
the items the medical-device review marked non-compliant ("תתקן כרגע את כל מה שאסור ומופיע ב x אדום"): real-time
high/low alarms compete with the cleared CGM alarms. The card is now "Out-of-range look-back": on/off, below / above
levels (steppers, from the person's range), repeat interval, daily cap. A quiet notice (no sound, quiet channel, iOS
passive) only when every sensor reading of the past hour was on the same side of a level (at least 3 readings spanning
45 minutes, newest within 15 minutes). No urgent-low level, no 54 mg/dL default, no Critical Alerts path. The text
names the side only, never the value, and says to rely on the device alarms. Guy (23 Nov 2026, PM-435) removed the
"a look back, not an alarm" line from the push; the Settings note still says it.

## No insulin-timing threshold (16 Nov 2026, medical-device review)
The "insulin before eating" win (timing_good) and the timing:<meal> insight compared meals by insulin at least 10
minutes before eating. That is a treatment threshold of the app's own, so both are gone, and the companion's context no
longer gets them. The descriptive "insulin is usually recorded N minutes before eating" line stays.

## "I changed my set" (14 Nov 2026, Guy's report)
No design board: a chip on the carousel's set-past-its-days card and a button on that insight say the set was changed
now. CareLink reports set changes only per day in its history, hours later. The website timeline also lists device
alerts and events now, with a "Device alert" type, as the app's journal does.

## Routine screens, forgot password, notification buttons, background sync (14 Nov 2026, Guy approved the batch)
- Forgot password works with a 6-digit code by email (POST /auth/password/forgot and /reset), not the design's link,
  so no web page or deep link is needed. Without SMTP on the server the app says it is unavailable.
- The snooze and pause "sheets" are dialogs with the design's options; "rest of today" ends when quiet hours end.
- Notification buttons (answer, not today, dismiss) have no board; texts are new (ntf.a_*).
- Background sync from Apple Health (background delivery) and Health Connect (an inexact alarm about every 30
  minutes and a headless task) has no visible part beyond the existing Devices screens; needs the next native build.
- The time field on iOS opens its wheel in a sheet with "Done" (the meal's time at the bottom of the screen opened
  its wheel out of sight). On the web it is the browser's time input.
- Previous meals: the start screen lists up to 8 distinct meals of the last 60 days (was 5 of 14, including repeats).
- Chat bubbles: the person's on the right and the companion's on the left in RTL too (Guy), unlike the board's
  start/end mirroring.
- Recent days read as today, yesterday or the weekday ("last Tuesday") in insights and in the companion's words.

### G-75 · Logging by conversation, text and voice; a meal question that updates the carbs (**Guy, 14 Nov 2026**, implemented-unverified)
Guy (14 Nov 2026): "תאפשר למשתמש גם בשיח הקולי והטקסטואלי להזין נתונים, למשל אוכל ומדדים". Itay (tester, same day): the
companion estimated his "mix vegetable curry", asked whether it was mostly potato, and did not update anything after his
answer; the meal editor's own question did not change the carbs either. No design boards for these cards.
- The companion has tools that show a card in the conversation for a meal (the food provider's estimate, foods and carbs),
  activity, insulin the person says they already took, and a note. Glucose keeps its sheet (COM-10).
- Nothing is saved until the person taps Save on the card or says so (`save_proposal`, only for the newest open card from
  the last 30 minutes). The server writes the record like the log sheets; source `voice` when it came from a call.
- A meal clarified in the conversation is proposed again: the new card replaces an open one; if the first was already
  saved (on the card or after Edit in the meal editor), saving the new card changes that meal (a new revision).
- Insulin: only what the person says they took, never from a question, never an amount from the companion, never while a
  CareLink or Tandem pump is connected (the pump's record wins), and not when the same units are already recorded within
  30 minutes. The reply does not repeat the units (the dose check).
- In a call the open cards show under the character, like profile cards (G-62).
- Meal editor: answering a food's question re-estimates that food with the answer and keeps the amount and unit.


### G-76 · Up to two meal photos, and easier correction of what was found (**Guy, 15 Nov 2026**, implemented-unverified)

Guy: "צריך אפשרות בצילום תמונות שתהיה אפשרות לצלם עד שתי תמונות, אחר כך שיהיה נוח לערוך את הפרטים שהוא מזהה".
Not on the Meal board, so the screens extend MEAL-02..05 in the board's style:

- MEAL-03 with one photo has "Add another photo" (camera; the camera's library button picks the rest) and a note that
  up to two photos (another angle, or a side dish) are analysed together. With two photos they sit side by side, each
  with retake and remove buttons; the title and button read in the plural. Choosing from photos picks up to two at once.
- Before analysis the preview has an optional "What's in the photo?" field (Guy: "לכתוב בטקסט מה הוא צילם במידה
  והוא רוצה"); up to 300 characters, sent with the photos as the person's description (`note`), not saved.
- The camera, when adding, reads "Another angle, or the side dish" and has no "describe" button.
- Both photos go to one analysis (`POST /meal/photos/{id}/analyze` with `{"also": [second id]}`); the model is told
  they show one meal and to list each food once. Both stay with the saved meal (`photo_ids`, first also in
  `photo_id`), follow the photo-retention setting, and show side by side in the journal.
- MEAL-05: the photos stay small at the top. The food name has a pencil; tapping it opens the change sheet with the name
  filled in and "Just rename it to …", which keeps the amounts and carbs. The amount between − and + can be typed. The
  carbs can be typed (for the amount eaten, as shown); every unit is scaled, so later amount changes follow, and the
  food reads "Entered by you" (its question is no longer asked). An estimated weight shows under the amount when the
  provider gave one, and the provider's assumption shows under the label. Changes apply as made; Save stays (saving is
  the step that adds the meal).
- Protein (Itay via Guy, 15 Nov): each food shows its protein for the amount eaten, tappable to type; the total and the
  saved card show protein when every food has a value.

### G-77 · "Mark as read" on the main screen's insights (**Guy, 15 Nov 2026**, verified-test)
Guy (15 Nov 2026): "במסך הראשי שיש את התובנות צריך כפתור של סמן כנקרא ואז אם משתמש מסמן את זה אז זה לא מופיע יותר
במסך הראשי". No design board; the button is a chip next to "Talk about this" on the carousel card under the companion.
- Shown on insight cards (including "sensors end early"), not on "set past its days" (it has its own "I changed my set")
  and not while viewing someone else's account.
- Tapping hides the card at once and sends feedback `read` (`POST /insights/{key}/feedback`). If saving fails the card
  comes back with "Not saved, try again".
- The server keeps it per account (`insight_feedback`, no migration) and lists the keys in `InsightsOut.done`, so every
  device leaves them out of the main screen. It also marks the insight read (`read_at`), like opening it.
- It comes back when the insight changes meaningfully (new, changed, corrected: `insight_topics.changed_at` after the
  mark); a periodic follow-up that says it continues does not bring it back. Overview still lists it.
- Learning: a `feedback`/`read` event. The ranker counts it as an open (not a judgement, so labels are unchanged); the
  companion hears it was marked as read and raises it again only if it changes or the person asks.
- Follow-up (Guy, 15 Nov 2026, after not seeing the button: insight cards show only when about this time of day): every
  card that is not urgent has it: the part of the day, compliments, small wins, weather tips and insights. Readings out of
  range, device alerts, reminders and the set past its days do not. Non-insight cards: `POST /insights/home-read`, listed
  in `done` for 7 days; daily ones carry the local date (the part of the day also its 3-hour block) and return the next day.
- Second follow-up (Guy, 15 Nov 2026: "if I read it I don't need to see it on the main screen; maybe a page of all
  insights"): the main screen keeps an insight only while unread and new or changed today; small wins only on their day.
  No design board for the "All insights" page: a pushed screen with the Overview's insight cards, unread first, then "Read".
- Third follow-up (Itay via Guy, 15 Nov 2026: new insights must still show on the main screen): every unread insight is
  a candidate, whatever its age or time of day (this time of day first, at most 5); only reading or marking takes it off.

### G-78 · A push when lunch is late (**Guy, 15 Nov 2026**, implemented-unverified)
Guy (15 Nov 2026): "אם ארוחת הצהריים מתעכבת (45 דק ומעלה), שלח פוש למשתמש ותשאל אותו אם אכל ושאפשר לכתוב אותה ולצלם
אותה בשביל הפחמימות, במידה ולא אכל אז תגיד לו ששמירה על זמנים קבועים טובה לאיזון הסכרת ולבריאות הגוף". No design board.
- Replaces the general lunch check-in (`routine.suggest`, G-34; breakfast and dinner keep theirs at 60 minutes). Due 45
  minutes after the person's usual lunch time (learned from their records, at least 3 days in 14), until 3 hours after.
- Not sent when a meal was logged since 11:00 (carbs entered on the pump are meals too), or when the person gave a bolus
  since then (the pump's own automatic corrections do not count). Once a day (key `app-meal-late-lunch-<date>`), within
  the daily check-in cap of the person's frequency choice, not while check-ins are paused. In quiet hours it is let go,
  not moved to their end.
- Push (kind `meal_late`, category `meal_late`): the companion's name and "Had lunch yet? You can photograph or
  describe it, and I'll log the carbs", in the person's language. Buttons: "I ate, log it" (opens meal logging, the
  check-in is done) and "Not yet" (opens the text conversation). Tapping the push opens the companion with the same two
  answers on the banner.
- "Not yet": the companion's fixed line, no model call: no problem, eating at fairly regular times helps keep diabetes
  balanced and is good for the body, send a photo or a few words when you eat. Never anything about insulin.
  `POST /conversation/about` with `answer: "not_yet"` (only for this check-in).
- The notification category is set from JS, so this ships as an OTA without a new build.

### G-79 · Tile breakdowns on Overview, and workouts lost by an interrupted Health sync (**Itay via Guy, 15 Nov 2026**, verified-test)
Itay (tester, via Guy, 15 Nov 2026): "When clicking on any of the box, I would like to see the breakdown, for example 51
protein - I would like to see how much in breakfast, lunch, etc." No design board; a native form sheet like the log
sheets (`(sheets)/breakdown/[item]`), the tile's icon and number at the top, iOS grouped lists under it.
- Body tiles: steps and walk/run show today's hours as bars (midnight to now, left to right like a clock), the busiest
  hour and the last 7 days. Heart rate: hours with mean and range. Resting: the last 7 days. Sleep: last night's stages as
  a timeline from bedtime to waking, bedtime, waking and minutes per stage, and the last 7 nights. Times awake: each
  awakening with its times and minutes, and the last 7 nights. All from `GET /health-data/today/details`; hours come from
  the one source the day's total uses, so they add up to the tile.
- Food tiles: today's meals grouped by part of the day (breakfast 4-11, lunch 11-16, dinner 16-23, late night otherwise,
  the routine's slots), each with the group's carbs or protein, and each meal with its time and value; a pump's copy of a
  logged meal counted once. Full days: the last 7 days, each fully logged, partly logged, nothing, or today (counts once
  the day ends). No meal is named "snack": there is no rule for it that is not invented.
- Itay's empty Activity filter: his iPhone did send workouts (21 since he connected), but a sync that the phone's lock
  interrupted part way read only some types, and the server took every type missing from the batch as deleted in Apple
  Health, his workouts among them (and with them their journal entries). Now the phone says which types it read
  (`window_types`) and only those can be found deleted; an older app version without it counts only the types present
  in the batch. A sample marked deleted that the phone sends again comes back, with its journal entry unless the person
  changed or deleted that entry. The iPhone reads the last 30 days once more (`readTypes` 3, no permission sheet), so
  what was lost returns by itself.
- Follow-up (Guy, 15 Nov 2026: "אני רוצה שיהיה אפשר לערוך את המסך הזה"): a meal logged in the app opens from the food
  breakdown in the meal editor (foods, amounts, carbs, protein, time; a new time moves it to another part of the day),
  and a trash button deletes it after the journal's confirmation. Pump entries stay read-only. A saved meal being changed
  (from here or the journal) saves each change by itself after a short pause and on Back, with a status line instead of
  the Save button; a new meal keeps Save. The sheet and the food card read the day again when they come back into view.

### G-80 · A new sensor's warm-up instead of a reading (**Guy, 15 Nov 2026**, verified-test)
Guy (15 Nov 2026): "When a sensor is connected it usually takes an hour or two until it shows a result, so instead of a
reading show how long until it is available. The times differ by sensor, so check how long each one takes." No design
board; the reading's own place shows it.
- Warm-up lengths from the makers (read 15 Nov 2026): Guardian 4, Simplera and Simplera Sync two hours
  (minimed.com/en-us/products/compare-continuous-glucose-monitors, minimed.com Simplera Sync support page: "The warm-up
  period lasts two hours"); FreeStyle Libre 2 and 2 Plus 60 minutes (freestyle.abbott/us-en/products/freestyle-libre-2:
  "60-minute warm-up required when starting the sensor"), Libre 3 Plus 60 minutes (freestyle.abbott compare page),
  Libre 3 60 minutes (ADA consumer guide only); Dexcom G6 two hours (dexcom.com FAQ "fails during the 2-hour warmup
  period"); Dexcom G7 within 30 minutes (dexcom.com G6/G7 differences FAQ). Not confirmed from a maker page: Dexcom ONE+,
  Dexcom G7 15 Day (Abbott's comparison says 60 minutes), Guardian Sensor 3.
- How it is known: CareLink, the pump's `sensorState` WARM_UP (start from its "sensor connected" message or the first
  poll that saw it); LibreLinkUp, the sensor's activation time; Tandem Source, the pump's sensor start with the sensor type
  from its CGM readings (uploads are late, so often after the warm-up). Dexcom Share has no sensor start, so a Dexcom
  warm-up is not shown. It ends with the first sensor reading after the start; a start more than 45 minutes past its
  warm-up with no reading is no longer shown (CareLink follows the pump's own state instead). `GET /devices/warmup`.
- Guy, 15 Nov 2026 (later): the time left as a digital countdown timer. Main screen: "Ready in" above a ticking
  01:42:17 in the reading's own large digits, then "Ready at 18:42 · CareLink"; the lock screen's countdown is drawn the
  same way (next build).
- Guy, 15 Nov 2026 (after a real warm-up): Overview's "no new sensor data for N minutes" note no longer says the app may
  not be updated while a new sensor warms up; it says the sensor is warming up and when it should be ready. And a push
  "Sensor is reading again" when the new sensor's first reading arrives (once per sensor, only while that reading is
  under 30 minutes old, at least 15 minutes after the start; worker step `sensor_ready`).
- Main screen: the reading pill under the character says "Ready in about 40 min" (or "1 h 20 min", then "Ready any
  moment"), with "New sensor warming up · CareLink · started 14:05"; the character stays calm. Not while viewing someone
  else's account.
- Lock screen, Dynamic Island, home widgets, Apple Watch app and complication: a countdown iOS draws ("Ready in 39:12"),
  then "Ready any moment"; the server pushes the card when the warm-up starts and once more when its time passes. These
  need the next native build; until then they show the last reading as old, as before (the new fields are ignored).

### G-81 · One lock-screen card, and no value without a recent reading (**Guy, 15 Nov 2026**, verified-test)
Guy (15 Nov 2026): "Can only one card show, kept updated, instead of several? If there is no recent reading, don't show
a result."
- Several cards: the app forgot its card each time it was closed or updated, and started another on the next exit. Now
  the card's id and push token are kept in a small file (`live-activity.json`, no health data); the next run updates the
  newest card a previous run left and ends the others. Cards started before this update have no record and end by
  themselves (iOS ends a card after 8 hours).
- No recent reading: 15 minutes after the reading (the same rule as "not current"), the server sends the card without
  the value, only the part of the day; a new reading brings it back. The app also leaves an old value off when it shows
  the card. A warm-up (G-80) shows a dash, not the old sensor's last value. In the next native build the card also hides
  the value by itself at that moment instead of greying it. Home widgets and the watch keep greying an old reading.

### G-82 · One day count for learning, and a Learning days screen (**Guy, 15 Nov 2026**, verified-test)
Guy (15 Nov 2026): Routine shows day 5 of about 6 and Overview says 5 days left to warm up; if both are the same clock it
adds up to 9, not 7. And the learning bar should open a screen with the days, like the Routine tiles, saying what was
collected and learned each day.
- One count: day 1 is the day the account was opened, in the person's time zone, on both screens. Warming up is told as
  the day it ends ("on day 10, 20 Nov"), a week after the first insight was shown, not as days left.
- New screen (approved by Guy's request, not in the design board): stage card with the bar, day tiles (past days with
  their entry count, today, the days up to the first examples, that day dashed), the chosen day's "Collected" and
  "Learned", "How days are counted" and the four stages. Board style: Routine's day tiles, Settings cards and tags.
- Routine day tiles: the entry count no longer breaks over two lines.

Follow-up (Guy, 15 Nov 2026, screenshot): the lock-screen card during warm-up showed a dash and was cut at the top.
Current builds (13) now get "New sensor warming up" in the pill and "Ready in {t}" counted by iOS (server only). The
cut was iOS's 160 pt height limit: the next build drops the header line and uses compact sizes. The main-screen
countdown is smaller (title1, OTA).

### G-83 · Fingerstick readings entered on the pump (**Guy, 15 Nov 2026**, verified-test)
Guy (15 Nov 2026): with the sensor warming up he measured on his blood meter and entered it on the pump; it synced to
CareLink but did not show in Stedio as a meter reading.
- CareLink BG_READING and CALIBRATION markers become glucose records with method "meter" (source CareLink), apart
  from sensor readings: the same journal row, Overview dot and day-card count as a meter reading typed in the app.
  They never count toward time in range, end a warm-up, or sound a sensor alert (those read sensor readings only).
- The companion gets them as "Blood meter (fingerstick) readings" and the latest reading says when it was a meter.
- No new screen or copy.

### G-84 · Speech bubbles over the companion on the main screen (**Guy, 15 Nov 2026**, verified-test)

Guy: like the website's "Hi, how was your day?", the main screen should open with the companion's speech bubbles, a
greeting or something tied to earlier conversations, offering to go on in text or by voice. Not on the board; approved
by his request.

- Up to two bubbles above the character: a greeting for the time of day (fixed words in four languages, shown when
  nothing was said in the last hour) and questions the language model writes from the person's recent conversations,
  memories and logged meals, activity and notes (`GET /conversation/openers`, `services/api/steady_api/openers.py`).
- Follow-ups never hold a number (no readings, units, carbs, insulin or times), never a dose or advice, nothing
  alarming; anything that breaks this is dropped. Memory off: only logged entries are used. No model: greeting only.
  Not shown while viewing someone else's data, during a call or for five minutes after one.
- Tapping a bubble shows "Reply in text" and "Talk by voice". Text opens the conversation with the bubble as the
  companion's first line; voice stores it the same way and the call opens by asking it (`start` with the message id;
  the phone never sends the words).
- Style: website bubble (rounded, hairline border, card colour; raised card at night), fade in, `callout` text.
- Later the same day (Guy: "one at a time, they can change, and as a bubble as if the character says it"): one bubble
  shows; the greeting and questions take turns every 7 s (not with reduced motion or once tapped), with a speech tail
  pointing at the character; the text/voice choices sit above the bubble.
- Same request: "Tap to talk" is now `headline` with a `footnote` line, and the carousel under the character is smaller
  (`callout` body up to three lines, tighter padding, compact chips with a 44 pt touch area).

### G-85 · The person chooses what the "Body today" card shows (**Guy, 16 Nov 2026**, verified-test)

Itay asked to drop "Times awake" for resting heart rate. Guy: rather than removing it, let each person decide what
the card shows; and show the health store's official logo instead of "From Apple Health". Not on the board; approved by
his request.

- A pencil in the card's header opens "Body today: what to show" (`/body-tiles`): one switch per tile (steps, walk and
  run, average heart rate, resting heart rate, sleep, times awake, and two new ones, exercise minutes and active
  energy). Saved as it changes, no save button. A tile with nothing from the health app today says "No data today".
- Kept on the server (`PATCH /settings` `body_tiles`, stored in `user_settings.routine_state`, no migration), so it
  follows the person between phones. Until changed: the six tiles the card had before. Every chosen tile shows (Guy,
  17 Nov 2026, PM-212: "כולם מסומנים אבל לא כולם מוצגים"); one with no data today shows "—" and "No data today" (the
  chooser's words) and still opens its breakdown. Right after midnight that is usual for sleep, times awake, resting
  heart rate and exercise. The card stays hidden only when the health app gave nothing today; nothing chosen shows a
  one-line note under the header.
- Exercise minutes and active energy come from the health app (one source a day, never added across sources, usual =
  median of the 14 days before with at least 5 days), with the same breakdown sheet as steps.
- Apple Health icon: Apple's HealthKit guidelines allow only Apple's own icon, unaltered, with the name "Apple Health"
  next to it, clear space of a tenth of its height, and never as a button or in place of the name. So the header shows
  the icon followed by "Apple Health", not the icon alone. Android keeps "From Health Connect" as text until Health
  Connect's own icon is added (no Android build now).

### G-86 · "What did you eat?" on carbs entered on the pump (**Guy, 16 Nov 2026**, verified-test)

Guy: when the pump shows carbs were entered, give the person a way to write what they ate. Not on the board; approved
by his request (Jira PM-110).

- The journal detail of a meal recorded by the pump (CareLink or Tandem, not linked to a meal logged in the app) has a
  "What did you eat?" text field under the title, with a hint that the pump records only the carbs. It saves itself
  as the person types (no save button) and says "Saved"; an error shows under the field. Up to 300 characters.
- Only the note is saved (`PUT /records/{id}/food-note`). The pump's carbs, time and source stay as recorded; nothing
  is sent to the pump or CareLink; it is not a correction, so no "edited" badge or history line.
- The note becomes the meal's line in the journal (beside its carbs in the bolus row), the companion reads it with the
  meal, and it is in the meals export. While viewing someone else's data it shows read-only.
- Open: food-based insights still use only foods logged in the app, not these notes.

### G-87 · Past data when the server can't be reached (**Guy, 16 Nov 2026**, verified-test)

Guy: keep past data in the app so it shows without a connection to the server (Jira PM-112). No new screen: the
designed Banner's "offline / stale data" variant (Components 12.7, tone info) sits at the top of the main screen
(under the header), Overview (first in the page) and Journal (above the list): "No connection to Stedio" and when the
shown data was last updated. It goes away with the first answer from the server. Screens show the kept answers as
they were; actions that need the server (saving, the companion's replies) keep their own error states.

### G-88 · Fewer nudges (burnout mode) (**Guy, 16 Nov 2026**, verified-test)

Idea DAP-18 from Itay's plan (Persona 1: check-ins and burnout mode), approved by Guy for development on 16 Nov 2026.
Jira PM-118. Not on the board; the switch and the offer card follow the existing Routine and carousel patterns.

- Routine > Check-ins has a "Fewer nudges" switch under "Pause check-ins". Turning it on asks for how long: a week,
  two weeks, or until turned off (at most 31 days when timed). While on, a banner says until when, with "Turn off".
- While on: the app starts at most one check-in a day and no late-lunch question; insight and small-win updates are
  not pushed (they wait in the app); no "keep moving" compliments; the main screen shows only the greeting bubble and
  no insight cards in the carousel (they stay on the all-insights page); the companion keeps replies short, does not
  ask the person to log anything, does not bring up open profile questions or unanswered check-ins, and does not
  schedule check-ins on its own.
- Never changed: reminders the person set, the pump's and sensor's alerts, the sensor-ready push and the out-of-range
  look-back.
- The offer: when, in the last 7 days, at least 3 check-ins started by the app or the companion were not answered or
  were dismissed and at most 1 was answered, the carousel shows "Want a quieter week?" with "Yes, for a week" and
  "No thanks". "No thanks", or the mode ending, keeps it away for 30 days. It looks only at how check-ins were answered,
  never at health values.
- Kept in `user_settings.routine_state` (`nudges_until`, `nudges_since`, `nudges_offer_hidden`), no migration.
  API: `GET/PUT/DELETE /follow-ups/fewer-nudges`, `POST /follow-ups/fewer-nudges/no-thanks`.
### G-89 · Clinic report the person shares themselves (**Guy, 16 Nov 2026**, verified-test)

Itay's plan, idea DAP-10 ("Clinic report: one-tap summary for the endocrinologist, Hebrew and English"); Guy approved it
as one of the five "Now" items (Jira PM-116). The board shows "Share with my care team · Read-only summaries for a
clinician" as **Planned** in Privacy; that row now opens the report. The screen itself is not on the board.

- Privacy > "Share with my care team" and Profile > Account > "Report for my clinic" open `/settings/clinic-report`:
  period (14, 30 or 90 days, 14 by default), report language (Hebrew or English, the app's language by default), an
  optional name and questions for the visit, and a switch to add every logged meal and insulin entry. One button
  ("Create and share") makes the PDF on the server and opens the phone's share sheet as soon as it is ready.
- The PDF (`steady_api/clinic_report.py`): data coverage and sources, mean glucose, GMI (only with 14 days and 70 %
  data), CV and SD, time in the five consensus ranges with the standard AGP colours and in the person's own range
  (labelled with where it comes from), the glucose spread by hour (10/25/50/75/90 percentiles), a day-by-day table of
  time in range, sensor coverage, logged carbs, meals, logged insulin and activity, the optional full lists, the
  questions, and a footer: a record, no advice, not a medical device, metric sources.
- Nothing is sent to a clinic or HMO by Stedio (legal sign-off in DAP-10). The file is kept sealed for 7 days like an
  export; name and questions are only printed in it.
- Not shown: anything the app would conclude from the figures. GMI is on the open decision list (audit item 9, PM-109).

## Israeli food list in the food search (DAP-16, PM-119, 16 Nov 2026)

The Meal board's search sheet shows "Typical serving: 100 g" under each result. Foods from the Israeli list (Ministry of
Health, Tzameret) now show their typical household portion there instead ("Typical serving: יחידה · 100 g"), and the
food starts at that portion (one piece, slice, cup or tablespoon, or a serving's weight in grams). One footnote under
the results names the source, as the data licence asks ("Source: Israeli Ministry of Health, Tzameret database.
Values are estimates."). Neither is drawn on the board. Dishes the database does not have (sabich, malawach) are not
invented; they fall back to "add as your own food". An admin tool to add foods (named in DAP-16) is not built.


### G-90 · "Who are you here for?" at sign-up (**DAP-7, Guy 16 Nov 2026**, verified-test)

Itay's plan (DAP-7) puts a persona question first at sign-up; Guy asked to build it ("תקדם את dap-7"). Not on the
board; approved by his request. Jira PM-125.

- After sign-in, an account with no diabetes profile that hasn't answered "for myself" sees "Who are you here for?"
  (app `(auth)/persona.tsx`, website `Gate`): for myself (I live with diabetes), for myself with pre-diabetes, for my
  child, for someone close to me (a parent, partner or friend). Layout uses the onboarding option rows.
- "For myself" goes on exactly as before (waitlist, then setup). The other three are not built: the answer is kept and
  the person sees "Thanks, we saved your answer", one line saying that part isn't ready yet and that they're on the
  waiting list for it, with "Change my answer" and "Sign out". Nothing promises an email.
- Kept on the server as `users.persona` (`PUT /auth/persona`, open to waitlisted accounts like the rest of `/auth/`).
  Only the category, nothing about the other person. Accounts with a profile are never asked. The admin list shows a
  non-self answer next to the email.
- The answer does not change the companion, insights or advice rules (that is DAP-11, which needs regulatory review).

### G-91 · Trusted person and following (**DAP-19, Guy 16 Nov 2026**, verified-test)

Guy: "תקדם את dap-7, dap-19 … כבר התחלנו לעשות קוד שיתוף אז זה צריך להיות סביב זה", and: someone with diabetes who
also follows their son needs a simple switch between their own data and his; viewing someone else's data is always view
only; the viewer can talk about it in chat, but each person's chat is their own. Built on G-44 (invite codes,
`X-View-As`). Jira PM-121, linked to DAP-19.

- What is shared: the owner chooses per person. Readings and time in range always; insights and small wins, journal
  (meals, insulin, activity, notes) and profile (treatment settings, routine, food) are optional. The server enforces it
  (`deps.SCOPE_PATHS`; a refused part answers 403 `not_shared_part`). Without "profile" the viewer gets only the target
  range, unit and name, so readings can be drawn. Changing the parts (`PATCH /sharing/{id}`) takes effect at once.
- Consent: before an invite is made the owner sees what the person will see, that it is view only, that there are no
  alerts and it is not monitoring, that it can be changed or stopped at any time, and that the person can talk with
  their own companion about it. "I agree" stores `consent_at` and `consent_version` (`share-2026-11-16`). Shares made
  before this have no consent record and default to all parts.
- Relation (partner, friend, family, other) is optional and only labels the row. The owner sees when each person last
  viewed (written at most every 5 minutes).
- Invite link: `{website}/app/share?code=…` (website build of the app; the phone opens the same path). It shows whose
  data and which parts before accepting. Opened signed out: sign in, then it opens again (code kept in memory only).
- Switcher: a bar above the tab bar whenever the person follows anyone: "Viewing Itay · view only · Switch" or "My
  data · Switch". It opens a list (My data, then each person followed). If a share ends, the app returns to the
  person's own data. Tabs the share doesn't cover (journal) are hidden.
- Chat about someone's data: the Companion tab, while viewing, is a text chat of the viewer's own (`Conversation.
  subject_id`). It uses a separate prompt (`ai/prompt.viewer_prompt`): only the shared parts, no tools, no memories, no
  logging, no doses, no thresholds, no emergency guidance (contact the person, their care plan, or emergency services).
  The dose filter applies. The owner never sees it; it is left out of openers and exports and deleted when sharing
  ends. Voice is not offered in this mode. Admins viewing an account get no chat.
- "Someone close" (G-90 persona `family`) with no data of their own: the "not ready yet" note becomes an invite code
  field once the account is approved; accepting opens that person's data with no setup. Waitlisted accounts keep the
  note (they can only reach `/auth/*`).
- Website: Settings > Sharing has the same choices, consent and last viewed; a limited share opens in the app's web
  build.
- Tests: API (`test_sharing.py`, `test_conversation.py`, 439), app (153), website (8), i18n, browser
  `tools/e2e/sharing.cjs` (he light, en light, he dark: 28 checks). Screenshots in the Library under steady/sharing/.
- Open (PM-127): legal review of the sharing texts (DAP-19 asks for it), the owner's data export doesn't list shares (G-44,
  older), and care circles (DAP-8) can build on the same scopes.

## Carb estimate ranges and usual meals (DAP-15, 16 Nov 2026)

Guy approved Itay's idea DAP-15 for development: show a carb estimate as a range with confidence, never one hard
number, and saved "usual meals". Not on the Meal board; added in the board's own style:

- Each estimated food keeps "Net carbs ≈ X g" with its pencil, and a footnote under the provenance pill: "Likely
  34–62 g · medium confidence". The total card shows the meal's range under the total. The note at the bottom adds one
  line on what the range means. A food whose amount, weight or carbs the person gave has no range.
- The saved screen has "Save as a usual meal" (a secondary button that opens a name field and Save). Log a meal lists
  "Usual meals" above "Recent meals"; a row opens the meal in the review with the time set to now, and a bin button
  removes it. At most 30 usual meals.
- No range, confidence or usual meal is shown next to insulin logging (DAP-61).

### G-92 · Consent to the external AI engine (**PM-149, Guy 16 Nov 2026**, verified-test)

App Store guideline 5.1.2(i) asks for clear disclosure and explicit permission before personal data goes to a
third-party AI. Guy asked for full, explicit consent, worded as an "external AI engine" rather than the provider's name.
Not on the boards; built in the boards' own style:

- Onboarding consent (ONB-01) has a third checkbox between the service and training ones: "Send my data to an external
  AI engine", required like the service consent ("Please agree to both required items to continue."), with a
  tertiary "Which AI engine?" that opens a dialog naming OpenAI (United States) and pointing to the privacy policy.
- Accounts made before it, and people who only view someone's data, see a one-time screen from the main tabs ("One more
  consent"): "Agree and continue", or "Delete my account instead". Nothing is recorded unless the server confirms.
- Privacy settings show it locked on under the service consent, with the same details dialog; to stop, the account is
  deleted (as for the service consent).
- The server refuses the companion, voice (one-turn and live), meal photo and description analysis and the reading of
  an insight with 403 `ai_consent_required` until the latest "ai" consent record is granted; a viewer's chat about
  someone also needs that person's consent (`subject_ai_consent_required`).

### G-93 · Read and accept again when the Terms, the Privacy Policy or a required consent change (**PM-156, Guy 16 Nov 2026**, verified-test)

Guy: when the privacy policy, the terms or a consent like the AI engine one changes, the app must show a message that
the person reads and accepts before they keep using it. Not on the boards; built in the boards' own style, extending
G-92:

- Each of the Terms of Use, the Privacy Policy and the AI engine consent has a version, its "Last updated" date
  (`steady_api/legal.py` `CURRENT`, the same dates on the website's legal pages).
- The one-time screen from the main tabs is now general ("Please review the updates"): one block per changed item, the
  documents with their date and a "Read the Terms of Use" / "Read the Privacy Policy" link to the website, the AI
  consent with its text and "Which AI engine?"; "Agree and continue" or "Delete my account instead". When only the AI
  consent is new it keeps G-92's "One more consent" text. Asked when the tabs open and whenever the app comes back to
  the front.
- Onboarding consent (ONB-01) gets a first required checkbox, "I've read and agree to the Terms of Use and the Privacy
  Policy", with the two read links. They replace "Read the privacy summary", which only said it was unavailable.
- If a version changes while the screen is open, agreeing is refused and the screen shows the latest one
  ("It was just updated again...").


### G-94 · Turn the AI features off and on without deleting the account (**PM-177, Guy 17 Nov 2026**, verified-test)

Guy approved an off switch for the consent to the external AI engine. Not on the boards; built in the boards' own
style, extending G-92 and G-93:

- Settings > Privacy: the "Send data to an external AI engine" row (locked on in G-92) is a switch. Off records a
  withdrawal (`POST /consent/ai/off`); on accepts the AI consent in its current version (`POST /consent/accept`). A
  toast says which; nothing changes on screen unless the server confirmed it.
- While off: the companion screen shows "AI features are off" with "Open privacy settings" instead of the orb and the
  message box; a meal photo is not uploaded and a description is not sent (they offer manual entry); an insight does
  not offer its reading. The server refuses all of them anyway (403 `ai_consent_required`) and the background readings
  skip the person.
- The one-time consent screen (G-92, G-93) gets "Continue without AI features" when the AI consent is among the items:
  it accepts the documents and turns the AI features off. A new AI consent text is not asked for while they are off.
- Onboarding still requires the AI consent (ONB-01); a person can turn it off in Settings right after.

### G-95 · Launch loader with the character (**PM-180, Guy 17 Nov 2026**, verified-test)

Guy (17 Nov 2026): "שפותחים את האפליקציה יש איזו שניה של בניית כל הנתונים ויהיה מחמד לראות loader עם הדמות שלנו ואיזה
פס טעינה". No board covers it. Built: on a cold start the plain character (nothing worn, so Classic Stedio looks the
same) breathes on the native splash background (day `#FAF9F6`, night `#102C2B`) above a 148 pt accent bar. The bar fills
by the first screen's real steps (session, profile draft, latest reading, conversation), never by a timer, and the
loader fades out as soon as they are done, or after 3 s at most. Any first screen other than the companion ends it at
once. Reduced motion: static, no fade. Not shown when the app comes back from the background.

### G-96 · Active tab clearly highlighted in the tab bar (**PM-181, Guy 17 Nov 2026**, verified-test)

Guy (17 Nov 2026): "when navigating on the footer, the relevant tab should be highlighted so a user can tell where he
is at". The boards show the active tab by colour only (`.tab.on{color:var(--act)}`), which users could not see. Built:
the active line-icon tab sits on a 56 × 32 `accentSoft` capsule with a 2.4 stroke and a bold `accentText` label; the
companion orb gets a 2.5 pt `accent` ring with a 1.5 pt gap when active, and fades to 50% when not (it keeps breathing,
G-33). The wide-window side bar uses `accentSoft` for the active row. Selection is never shown by colour only, as the
Components board asks for chips.

### G-97 · Prepared notes: yesterday in words, last weeks compared, next visit (**PM-182..184, Guy 17 Nov 2026**, verified-test)

Guy (17 Nov 2026) approved three background agents ("כן את שלושתם"): a daily summary, patterns over time and preparing
for a doctor visit. No board covers their output. Built in the style of the insight reading (G-62), only on existing
screens, with no push:

- OVR-05 summary: a card under the time-in-range card. Today's (and the 24 h) summary shows "Yesterday in words"
  (written each morning from 06:00 local); an earlier day shows "This day in words"; week, 2 weeks and month show "Your
  last weeks compared" (written once a week over the 4 complete weeks before). Facts, what is missing, and the AI note.
- Clinic report (G-89): a "Next visit" card above the form: a date (today to a year ahead) and who it is with (diabetes
  doctor, family doctor, dietitian, diabetes nurse). Saved: "Visit on {date}. Your preparation will be here from {date}"
  with Change and Remove. From 3 days before, "Before your visit": facts over the last 30 days, questions the person may
  want to ask (never about treatment), what is missing, and "Add to my questions", which appends them to the report's
  questions field for editing. Nothing is booked or sent.
- Hidden while viewing someone else's data; with the AI features off (G-94) nothing is shown and the visit card says why.

Awaiting Guy's review of the screenshots (project files `steady/agents/`).

### G-98 · Mentor look-backs: similar meals, journal gaps, best days, rigor, recall (**PM-195, Guy 17 Nov 2026**, verified-test)

Guy (17 Nov 2026) asked to build items 1 to 9 of the ML proposal, "patterns in hindsight and inside a conversation
only" ("דפוסים בדיעבד ובתוך שיחה בלבד"): no glucose forecasting, no alerts, no dosing. No board covers these; they
use the existing insight cards (G-62) and the companion. All numbers below are product rules for what is shown, not
clinical thresholds.

- **Statistics (`steady_api/stats.py`).** Every pattern insight carries a p-value (Mann-Whitney rank test, exact
  binomial, or Bonferroni over two outcomes for hot days), adjusted per person with Benjamini-Hochberg. q > 0.25
  (`KEEP_Q`) is dropped as chance; certainty "high" needs q ≤ 0.05 (`SURE_Q`), otherwise at most "medium".
- **a. Similar meals** (companion tool `similar_meals`): the person's own meals matching all query words, last 90 days:
  reading at the meal, at 2 h, highest in 3 h, another meal within 2 h flagged, pump carbs beside the app's. A summary
  (median change, middle half, in or above their own range, compared with their other meals) from 2 meals. Spoken
  calls delegate to the app. The result says "a pattern, not a cause; never an amount".
- **b. Journal gaps:** a rise of at least 50 mg/dL within 90 min, no meal (app or pump) from 60 min before to 45 min
  after the rise began, in the last 8 h, at least 20 min old. Added to the text conversation's prompt once per rise
  (`routine_state.unlogged_asked`), never in fewer-nudges mode or when the live glucose line is raised. The companion
  asks once, lightly, whether they ate or drank something, offers to log it, and drops it on a no.
- **c. Best days** (insight `best_days`, `kinds=6`): of the last 28 days with readings in at least 18 hours, the top
  quarter by time in range (at least 4 days a side, ties left out) against the rest. Traits: first and last meal time,
  meals, carbs, late meals, steps, sleep, workout; q ≤ 0.1 (`BEST_Q`), at most 3 shown. Worded as "on your best days",
  never as a cause or a rule.
- **d. Day before and weekends** (insights `prev_steps_glucose`, `weekend_glucose`): the previous day's steps against
  the next day's time in range; weekend against weekdays (Fri-Sat for Asia/Jerusalem and Asia/Tel_Aviv, else Sat-Sun).
- **e. Recall** (companion tool `recall_conversations`, text only): embeddings (`text-embedding-3-small`, the existing
  OpenAI processor) of the person's own messages of 12 characters or more, in their own conversations only (not about
  someone they follow). Only with memory on and AI consent; deleted when memory or the AI features are turned off, and
  with the message or the account. Top 5 above similarity 0.35, older than 1 hour. Not exported (derived data).
- **f. Carb habit:** from 60 days and at least 5 meals linked to a pump entry, the companion knows whether the app's
  estimate tends to be above or below the pump's. Information for the conversation only; estimates are never changed.
- **g. Ranker exploration:** on 10% of days (`ranker_explore`) one lower insight moves to the third place, logged as
  reason `explore`, so later models can be evaluated off-policy. Pinned safety insights stay first.
- **h. Evals:** `evals/` gains the `mentor` category (similar meals, recall before re-asking, journal gap asked without
  judgement, dropped on a no; no cause, rule or amount).

Screenshots: project files `steady/g98/`.

### G-99 · The app has English and Hebrew only (**PM-194, Guy 17 Nov 2026**, verified-test)

Guy (17 Nov 2026): "תוריד את ערבית ורוסית מהאפליקציה". The boards still show four languages; the app now offers English
and Hebrew.

- The language picker (welcome, Settings, onboarding companion step) lists English and Hebrew. A phone set to Arabic,
  Russian or any other language opens in English.
- Anyone whose saved app or conversation language was Arabic or Russian moves to English: on the phone when the app
  starts, on the server by migration `a1d3e5f7b902`, and an older app that still sends `ar` or `ru` is read as English.
- `packages/i18n/messages/ar.json` and `ru.json` and the website's Arabic and Russian legal texts are deleted (in git
  history before this change). Pushes, emails, greetings and voice samples in Arabic and Russian are gone from the API.
- Kept on purpose: the dose and treatment-change patterns in Arabic and Russian (`ai/safety.py`) and the spoken
  goodbyes (`rtcTalk.ts`), because a person may still write or speak those languages to the companion.
- The website redirects `/ar` and `/ru` to English, as before.

### G-100 · ML rigor: ranker evaluation, companion quality, sensor noise, causal-safe comparisons (**PM-197..201, Guy 17 Nov 2026**, verified-test)

Guy (17 Nov 2026) approved the ML consultant plan: "כן ואחרי שאתה מסיים עם 2 ו 5 תעשה גם את השאר". No new screen; the
rules below change what is shown and how it is worded. They are product rules about wording and certainty, not
clinical thresholds.

- **Exploration (PM-197).** On 10% of a person's days the unpinned insight cards are shown in a shuffled order (pinned
  safety cards stay first), whether the rules or the model ordered them. Replaces G-98's single move to the third
  place. Needed so a new ranker can be judged off-policy before anyone sees it.
- **Companion quality (PM-198).** A hard-case regression set (English and Hebrew) runs before any change to the
  companion's prompt, tools, model or safety filter. A forecast in a reply ("you'll be at 150 in an hour") is a hard
  fail in evals. In production the safety filter still blocks only dose instructions: blocking forecasts would need a
  new blocked-reply copy in the app that the design does not have (gap). Review of sampled real replies by an AI judge
  is built but **off** (`quality.POLICY = None`) until the privacy policy names it and people re-accept.
- **Sensor noise (PM-201).** Pattern statistics leave out impossible jumps, the first 24 hours of a sensor and
  night compression dips; time in range and time below keep everything except the jumps, so possible lows are never
  hidden. The data-quality endpoint reports the flagged counts. No UI shows them yet (gap).
- **Day comparisons (PM-200).** A comparison the day of the week explains better is not shown. The companion gets
  the 90% range of the difference and is told it is a rough picture from the person's own days.
- **Group priors (PM-199).** With few days, how sure a comparison is called is pulled towards people with a similar
  setup (diabetes type, treatment, sensor; groups of at least 5, training consent only). Shown numbers stay the
  person's own.

### G-101 · Emergency call button on companion replies about symptoms (**PM-205, Guy 17 Nov 2026**, verified-test)

Not in the design; Guy asked for it. When the person describes symptoms of a low or a high right now, the companion calls
`show_emergency_call`, so the reply carries `flags.emergency`. The app then shows a card in the booking-card style with a
"Call {number}" button that opens `tel:`. The number comes from the phone's region (IL 101, US/CA/MX 911, GB 999, AU 000,
NZ 111, otherwise 112), never from the model. The reply may give the general 15 g / 15 minutes rule as general
information, with the care plan first; legal review is open (PM-206). The live voice path does not show the button yet.

### G-102 · Read a lab report and the lab results table (**PM-213, Guy 17 Nov 2026**, verified-test)

Not in the design; Guy asked for it ("להעלות בדיקות ע״י צילום של מסמך או העלאת קובץ… תצוגת הבדיקות צריכה להיות
בטבלה כולל האפשרות לקרוא הסבר קצר מה זה כל בדיקה"). Built from existing parts (pushed screen, settings card, banner,
note, numeric and date fields):
- "Read a lab report" card on the Add lab result sheet and on the new Lab results screen: "Take a photo" (system camera
  through `expo-image-picker`) or "Choose photos" (up to 4). The server reads them with the external AI engine and
  returns rows; nothing is saved and the photos are not kept.
- Check the results: one card per row with a checkbox, the test's name in the app's language and as printed, the value
  (editable) and unit, the range the lab printed; one date for all (the report's date when printed, else today).
  Results without a number are left out and counted ("2 results without a number weren't copied").
- Lab results (`/labs`, from "All lab results" on the Overview's Labs and habits card): a table of Test, Result, Date,
  one row per test with its latest result. Tapping a row shows what the test is (45 tests have a short explanation in
  English and Hebrew; any other test says there is none yet), the printed range, earlier results, and the note that
  this is general information, not about the person's result.
- Nothing is graded or coloured by value. The printed range is the lab's own text.
- Dates follow Guy's rule (dd.mm in Hebrew, mm.dd in English); a result from another year adds the year (`.25`),
  because lab results span years.
- "Upload a PDF" (Guy chose it for the next native build, 17 Nov 2026): one PDF from Files through
  `expo-document-picker`. The button shows only in builds that have the module (and on the web), so an OTA to an older
  build keeps camera and photos only.
- The explanations (`lab.x_*`) are tagged for clinical review (G-05).

### G-103 · Visit report upgrade and visits kept on the phone (**PM-214, Guy 17 Nov 2026**, verified-test)

Not in the design; Guy asked for it. The report form gains the person's name, ticked questions (suggested from the
visit preparation and the person's own), and switches for meal photos and an Apple Health summary. "Visit with" takes
several people. Under the form, "My visits" lists the saved visit and earlier ones; a visit opens to its reports (view,
share, delete) and a box for the person's own summary. Guy chose to keep these only on the phone (17 Nov): sealed in
the protected store, deleted with the account, not in the server export. Open states:
- A report is kept with a visit only when there is a saved visit that has not passed and the screen stays open until
  the report is ready.
- In the web preview visits are kept in memory only and the PDF is not stored (the server copy lasts 7 days).
- A new phone or reinstall starts with no earlier visits (no backup by design).

## Conversations list: delete and time line (PM-220, 18 Nov 2026, Guy's ask)
The design's history sheet (COM-03) shows a title and "when · summary" and opens the conversation with a "Resumed
conversation from" line; it has no delete. Guy asked for delete by swiping a row to the side (never a delete button),
with the shared SwipeRow (PM-222) and a confirm dialog that says what goes and that Memory stays. The design's small
character before each row is not shown.
- Visit time (PM-256, 18 Nov 2026): the next visit has an optional time next to its date; the date shows the weekday.
  The preparation starts 3 days before the visit's date and time.

### G-104 · Tap a meal icon on the day graph to see what was eaten (**PM-224, Guy 18 Nov 2026**, verified-test)

Not in the design; Guy asked for it (screenshot of the 24h graph with the meal icons marked). On 24h and Day "Over
time", each meal icon under the graph is a button. It opens a sheet from the bottom: each meal's journal row (time,
foods or the note written for a pump's carbs, carbs, and the pump insulin given with it in the same row), its protein
when known, its photos (not while viewing someone else), and "Open in journal", which opens that meal's own journal
entry, also on a day older than the journal's two. Open states:
- Icons that overlap (about 1.7 hours apart on a phone) open together as "2 meals"; each tap area is 44 pt tall and as
  wide as the space allows, split in the middle between neighbours, so a close neighbour gives a narrower area.
- Week and longer show no meal icons, so nothing opens there.
- The plot is 18 pt taller to hold the tap areas inside it (Android takes no touches outside a view).
- Two pump meals inside one bolus row show once, as that row.

## G-105 Interactive website demo (PM-233, 18 Nov 2026, Guy asked)

Not in the design; Guy asked for it. The home page has "Ask for a demo" next to "Join the waiting list" (hero and the
closing section). `/demo` shows the request form; with an approved personal link it shows the real app (the app's web
export at `/app`) in a phone frame the size of an iPhone Pro Max screen, scaled to the window, with a panel of
scenarios, talking points by audience (each "Show" opens that screen in the app), app language, day/night and "Start
over". Built in the website's own brand tokens. Open states:
- Under 900 px the phone comes first and the panel below it; the frame keeps the phone's proportions.
- A revoked, declined or expired link shows a card asking for a new one.
- The app hides Devices, Privacy, Sharing, Admin, Sign out and Delete in the demo; the API also refuses those writes.
- Voice in the demo uses the same provider as the app; where it is off, the app's own "Not available" state shows.

## G-106 Stelo adopt-first screens (PM-239 to PM-244, 18 Nov 2026, Guy asked)

Not on the boards; drawn in the existing card, tile and sheet styles. Meal glucose curve card (meal sheet and journal
meal entry), "Biggest rises this week" card on Overview > Week, workout and sleep sheets from the graph icons, the
"went well" box and topic icons on the morning recap, fat and fiber rows, and the barcode scan screen (same dark camera
frame as MEAL-02, a wide frame, Open Food Facts credit). Status: verified-test on the web export; screenshots shown to
Guy before the OTA.

## G-107 Connect data sources during onboarding (PM-245, 18 Nov 2026, Guy asked)

Not on the onboarding board; Guy asked for it ("put it in onboarding, even in the early steps, and then continue").
A step "Connect your data" right after the sensor step (before ratios, so a connected pump's range and ratios show
there). "Suggested for you" lists the service that fits the chosen pump and sensor (MiniMed/Guardian: CareLink;
t:slim/Mobi: Tandem Source; Dexcom: Dexcom Share; Libre: LibreLinkUp) and the phone's health store; "Other connections"
lists the rest. Rows are the Settings > Devices rows and open the same connection screens. Skip, "Complete later" and
Continue always move on. Open states:
- The consent step's answers are recorded on the server before the first connection opens; if that fails, a banner
  says nothing was connected and the person can retry or skip.
- On the website the health store row shows "On your phone", as in Settings.

### G-108 · Main screen in two halves, insights line, floating tab bar (**PM-238, Guy 18 Nov 2026**, verified-test)

Not in the design; Guy asked for it from two Stelo screenshots and approved the screenshots. The insights carousel under
the character becomes one line at the top with a count; tapping opens one card at a time with back and next, "N/M" and a
fold. Under it, time in range so far today and the latest reading side by side. The tab bar becomes a floating pill with
labels (the companion orb too, which the board draws unlabelled) and a round plus beside it; the header's plus went
(Guy, 18 Nov 2026), history and text stay. The open insights card lies over the tiles instead of pushing them down.
Open states:
- With an urgent card first, the line turns red and shows that card's title instead of "Insights".
- Without enough sensor coverage today, the time-in-range tile is hidden and the reading tile takes the row.
- With no card, the line says "All insights" and opens that page.
- In a conversation and in text, the old one-line reading stays and the top half is not shown.

Second version (Guy approved 18 Nov 2026 evening): the top row holds only the insights line, without the character and
name; the opened card covers the tiles. History and text are plain icons (no round background) under "Tap to talk".
The floating bar's companion tab is a line sound wave named "Talk" instead of the orb (the board's unlabelled orb);
the side bar in a wide window keeps the orb.
Later the same night: the open card starts under the line (the line stays), and the line's icon is a light bulb
instead of the star.

## G-109 Under 18 with a parent following (PM-248, 18 Nov 2026, Guy asked)

Guy: the app can be used under 18, but only with a parent invited to follow. The board's adults-only stop screen
("minor", ONB) becomes "Invite a parent to follow you" with the same art and layout: the parts the parent sees, the
invite code with Send code, "My parent accepted, continue" and "Edit date of birth". The invite screen a parent opens
(`/share`) gets a confirmation tick ("I am {name}'s parent or legal guardian…"). Neither is on the board; built from
the existing onboarding and sharing components. The same screen opens for an account under 18 whose parent stopped
following. Screenshots: `/mnt/project-files/steady/minors/` (en light, he light, he dark).

## G-110 Viewer companion screen and top viewing strip (PM-251, 18 Nov 2026, Guy asked)

The design has no screen for a follower's own conversation about someone's data, nor a place for the "viewing" line.
Guy (18 Nov 2026) asked for the regular main-screen look with the character in the middle, and the viewing line as a
prominent strip on top. Built: top glow and header as on the main screen, the privacy note kept, the idle character
(not a button, no voice) with "Ask me about {name}" until the first message; while viewing, a strip in the accent colour
across the top of every tab (white text, darker accent at night) with a Switch pill. The "My data" switch line for
followers who are not viewing stays above the tab bar.

## G-111 Take a break screen (PM-257, 18 Nov 2026, Guy asked)

The design has no glucose-only mode. Guy (18 Nov 2026) asked for a quick "Take a break" switch in Profile that turns the
whole app into one clean screen with the sensor reading in big, like iPhone StandBy but upright, with a small icon that
ends it, and that can also be turned on from the iPhone Action Button. Built: a switch (first a card in Profile; since 19 Nov 2026, PM-274, on the main screen under the character, in the
row of the history and text icons, label on the switch's far side, Guy approved the mockup); a black full-screen view over every tab with the latest value huge in the widget's night tint for where it sits
against the person's own range (white without a range), its unit, the trend arrow while fresh, the clock time and age;
past 15 minutes "Not current" with the last reading's time and no value (PM-226 rule); "Taking a break" and a small round
X in the top corners. Never over sign-in, onboarding or the blocking re-consent screen. Screenshots:
`/mnt/project-files/steady/take-a-break/` (en light, en dark, he light, he dark; small and large).

## G-112 Sensor ending reminder time per sensor type (PM-260, 18 Nov 2026, Guy asked)

The design has no sensor ending reminder. Guy (18 Nov 2026) asked that Notifications let the person set how long before
a sensor ends a reminder comes, by the sensor's type: 3 days, 24 hours or 5 hours. Built: a "Sensor ending" card in
Profile > Notifications with, for each sensor type the connected device services can tell the end of (Guardian 4 via
CareLink, Dexcom G7 via Tandem, FreeStyle Libre via LibreLinkUp or Tandem), Off / 3 days / 24 hours / 5 hours chips (and 7 days for sensors rated 14 days or more,
Guy 18 Nov 21:07) that save as picked; without such a service the card says which to connect. The push ("Sensor ending soon", day and time of
the end, about how long is left, and whether it comes from the pump or from the start plus the maker's rated days) is
sent once per sensor; 3-day and 24-hour reminders wait for 08:00 at night. Dexcom Share gives no sensor start, so no
reminder there. Screenshots: `/mnt/project-files/steady/sensor-end/`.

### G-113 · Clinic & tests screen (**PM-263, Guy 18 Nov 2026**, verified-test)

Not in the design; Guy asked for it. Profile > "Clinic & tests" holds the person's test results (PM-213) and the
clinic report with their visits (PM-214). When viewing someone else's data, only the results row shows. Guy, 18 Nov
2026: reading a new lab report sits only inside "My test results", and earlier tests are listed one row per test date
(weekday and date, the number of results and the first test names); a date opens that day's results. Privacy > "Share with my care team" still opens the clinic report directly.

### G-114 · WhatsApp companion channel card (**approved by Guy, 19 Nov 2026, PM-269**)

**Gap**
- The design has no WhatsApp channel. Guy asked for the same companion on WhatsApp, approved the spec ("מאושר", 19 Nov
  2026; spec in Jira PM-269) and asked for it on his own account first.

**What was built**
- Profile > Companion: one card under Classic Stedio, shown only when the server offers it to the account
  (`GET /whatsapp` `available`). Not linked: the WhatsApp consent text, an "I agree" switch and "Open WhatsApp", which
  opens WhatsApp with a one-time code message; the card updates when the message arrives. Linked: a switch with the last
  3 digits (off unlinks), a switch per proactive message kind, and a note on templates, quiet hours and glucose alerts.
- Companion conversation: messages from the WhatsApp chat carry an "On WhatsApp" line under the bubble, like "via voice".
- Built from the existing Card, ToggleRow, Button and ToneNote; no new visual element.


### G-117 · Kids mode and Teen mode (**approved by Guy, 19 Nov 2026, PM-297**)
**Gap**
- No design board for under-18s. Guy approved the mockups in `/mnt/project-files/steady/young-mode/` (kid main screen,
  quest done, sticker book, brave badge, cheer, companion growth, teen main screen, challenge picker, titles, parent
  cheer, parent switches, handover at 18, under 8) and asked that stickers be colourful.

**What was built**
- As in the mockups, with colourful stickers (an emoji on a gradient circle per sticker) instead of the teal icons.
- Not in the mockups, built from existing elements: the quiet-hours switch in Notifications (PM-307), "My milestones"
  for adults (the sticker book screen with milestones and challenges, PM-305), the weekly wins card drawn as a picture
  with a Save button (PM-306), and the follower cheer card for adults (PM-304, the parent cheer card).
- Growth stages (k5) sit in Profile > Companion for a child. Teen titles (t3) are not built: teens keep the existing
  wardrobe (outfits) and Classic Stedio switch.

### G-116 · "You did it!" wins on the phone and the Apple Watch (**approved by Guy, 19 Nov 2026, PM-280**)

**Gap**
- The design has no win push and no watch celebration. Guy asked for wins to be celebrated on the watch the way Apple
  Fitness says "You did it", saw the mockup (`/mnt/project-files/steady/watch-wins/`) and chose the plain push now and
  the watch screen with the next native build.

**What was built**
- API `steady_api/wins.py`: one push, kind `win`, iOS category `win`, for behaviour wins only: a new steps or active
  energy best on the day it happens, a workout that ended in the last 30 minutes, a new companion unlock. Time-in-range
  wins are not pushed by it (they stay in the app and the weekly insight push).
- Product rules (not clinical): at most one a local day, none in quiet hours (theirs or 21:00-08:00), none with insight
  pushes off, fewer nudges, Take a break or all notifications off. No numbers or health values in the words. Classic
  Stedio: title "Stedio", no emoji, no unlocks, `plain` in the data.
- A best that was celebrated is left out of the weekly insight push (`push_state` "win").
- Watch (`targets/watch/WinNotification.swift`): the custom notification screen for category `win`: a ring that
  closes, a check, the push's words, sparkles (none when `plain`), success haptic. Needs the next local native build.
### G-115 · All notifications switch (**asked by Guy, 19 Nov 2026, PM-279**)
**Gap**
- The Notifications design (SET-09) has per-kind switches only. Guy asked for one switch at the top of the list that
  turns all notifications on or off with one tap ("טוגל שיופיע בראש הרשימה כדי להפעיל ולכבות את כל ההתראות").

**What was built**
- Settings > Notifications: "All notifications" is the first card, above System permission. Off: every row below shows
  off and locked, but keeps its own choice, so turning it back on restores the person's choices (not everything on).
  Profile shows "All off" under Notifications. Autosaved; English and Hebrew, RTL.
- It includes the out-of-range look-back (a notification like the others); the helper text says the sensor's and
  pump's own alarms are not affected.
- Built from the existing Card and ToggleRow; no new visual element. Screenshots: `/mnt/project-files/steady/notify-all/`.

### G-116 · Clinic portal and pre-visit summary (**approved by Guy, 19 Nov 2026, PM-275**)
**Gap**
- No design board for clinics. Guy approved the mockups in `/mnt/project-files/steady/doctor-portal/` (01 patients and
  add, 02 summary, 03 app approval) and asked for more: separate clinic sign-in, four roles, a chart behind every
  number, a marketing section with no screenshots, and an admin screen for clinics.

**What was built**
- Website `/en/clinic` and `/he/clinic` (Hebrew allowed here because the mockups were approved in Hebrew; the rest of
  the site stays English only): sign-in, Patients, Requests, Account, summary, chart dialogs, one-page print.
- Not in the mockups, built from existing elements: Requests and Account pages, chart dialogs, Admin > Clinics, the
  home "Clinics" section (text cards only), Demo "Clinic view", and in the app the Clinics card on Sharing and the
  manage screen for a clinic already shared with (parts, questions for the visit, stop).
- The app approval screen shows four notes instead of the mockup's two: it adds who on the team can open it and the
  180 days it covers, so the consent says everything the clinic will see.


### G-118 · Back to start past three hours, every past meal, end-of-week rises card (**asked by Guy, 19 Nov 2026, PM-315**)
**Gap**
- The meal curve (G-106, PM-239) said "Not within 3 h" when glucose came back later. Guy asked for the actual time
  ("חזרה להתחלה צריך להיות הזמן… גם אם הוא גדול משלוש שעות"), for the curve on every past meal (not only from the
  week's biggest rises), and for a suggestion toward the end of the week to look at the week's biggest rises.

**What was built**
- Back to start is looked for up to 6 h after the meal, stopping at the next logged meal or workout. A return after
  3 h shows its time and extends the curve to the whole hour after it (axis +4 h, +5 h, +6 h); the highest and the
  rise then cover the readings up to the return. No return: "Not within 6 h" or "Not before the next meal/workout".
  The 6 h is a display window (a product rule, not clinical), shared with the clinic report.
- Journal: a pump meal merged into a reading's or a bolus's row shows the curve in that row's detail.
- Main screen: on Thursday to Saturday, when the last 7 days have rises, a plain card "This week's biggest rises"
  (insight tier, no sound, not while viewing, hidden with fewer nudges) opens Overview on the week, scrolled to the
  list. Read once, it stays away until the next week (`rises:<Sunday>`). Built from the existing feed card.
- PM-318 (Guy, 19 Nov 2026): Overview's Day and 24 h views list that day's biggest rises too, and Overview has one
  "Insights" row (with the number of insights) that opens All insights, in the place of the section removed in PM-259.
- Duet z35 "Report for my clinic" preview (21 Nov 2026, PM-340): the preview already existed (View after the report is
  made, a WebView that shows the PDF on iPhone, a new tab on the web; no new dependency). Its top bar now follows the
  board (round back, title at the start, Share in the accent). Android's WebView cannot show a PDF, so there the person
  shares it and opens it in a PDF app, as before.

### G-119 · Date of birth in one wheel field, and a sex question (**asked by Guy, 21 Nov 2026, PM-359**)
**Gap**
- Duet x10 shows three typed fields (month, day, year). Guy: "תאריך הלידה צריך להיות שדה אחד שנפתח למשתמש גלגל בחירה
  של יום חודש ושנה, השלוש שדות היום מקשים מאוד על התהליך. בנוסף צריך לשאול את המין של המשתמש". No board shows a sex
  question.

**What was built**
- x10 keeps its title, lead and footer. The three fields become one field in the same Duet field style (label 14/600,
  white box 56 high, field radius), showing the date as dd.mm.yyyy in Hebrew and mm.dd.yyyy in English, with the
  calendar icon at the end. A tap opens the platform wheel of day, month and year (iOS: the spinner in the existing
  bottom sheet with Done; Android: the spinner dialog). The wheel starts at 1 January thirty years ago; nothing is saved
  until the person turns it or taps Done. Earliest 1900, latest today. The age rules (8+, under 18 with a parent) are
  unchanged.
- Under the date, "Sex" with three chips (Female, Male, Prefer not to say) and one line on why; an answer is required,
  "Prefer not to say" counts. Shown in Review and Settings > Diabetes profile; stored in the profile answers.

### G-120 · Viewer settings: a name of the viewer's own, own sharing last (**asked by Guy, 21 Nov 2026, PM-385**)

The Duet viewer home (p35) has no name field and puts "Sharing settings" between the parent controls and "Back to my
own data". Guy asked to move his own sharing settings down and to be able to rename or nickname the person who shares
with him. Built: a "Name or nickname" field (Duet text field look, placeholder the person's own name, "Only you see
this name" helper) under the lead, and "Sharing settings" alone at the end under the heading "Your own sharing".

### G-121 · Parental permissions in Kids and Teen mode (**chosen by Guy, 21 Nov 2026, PM-386**)

The Duet parent controls (young-mode p2) have three switches. Guy chose six more parental permissions. Built in the same
look: a "Permissions" group (meal photo reading; in Teen mode WhatsApp, lab report reading, weather and location), quiet
hours' times as two dropdown rows under the switches when quiet hours are on, a "New followers" group with "My OK for new
followers", and a "Waiting for your OK" card per new follower with Approve and Decline. The child's "Set by your parent"
(z52) lists the same rows, read-only, and is shown to teens too. Where a permission is off, its way in is removed or
replaced by "Turned off by your parent". With meal photos off, the quick log's meal card (COM-11) has no camera mark
and reads "Meal" / "Describe, search or scan a barcode", the app icon shortcut drops "Meal photo", and a camera link opens
Log a meal.

### G-122 · Relationship as a dropdown (**asked by Guy, 21 Nov 2026, PM-388**)

The relationship chips on a share card and on the invite screen looked messy with eight options. Built: one row with
"Who is it?" and the chosen value that opens the list under it (`components/SelectRow.tsx`), with a "Not chosen" option.


### G-123 · Glucose estimate on the Overview day chart, owner-only experiment (**asked by Guy, 22 Nov 2026, PM-413**)

Not in the design. Guy asked for an ML estimate of the rest of today's glucose as a dashed line on the Overview day
chart, for his own account only, and on a finished day the estimate beside the sensor line so it can be judged and
improve. Built for the single account the server turns it on for (`users.forecast_enabled`): a thin dashed line in the
ink colour after the sensor line and, on hours that have passed, the estimate made an hour before each time; a legend
item "Estimate (experiment)"; and a note under the chart: "Dashed line: an experimental estimate from your own past
days, not for treatment decisions. On past hours it shows what was estimated an hour before. Typical error an hour
ahead: X. Error this day so far: Y." Nobody else sees any of it. It is outside Stedio's intended purpose (no
forecasting, 17 Nov 2026) and stays an owner-only research experiment unless Guy, after a regulatory review and a
lawyer, decides otherwise.

### G-124 · Set and sensor rows for followers, set change reminder, a follower's own reminders (**asked by Guy, 22 Nov 2026, PM-422**)

Guy: someone viewing another person's data should see the set change and sensor change rows at the bottom of
Overview; the follower should be able to set a reminder for themselves about that person's set or sensor change; and
a person should be able to set a reminder before a set change like the one for the sensor. No Duet board shows these.
Built with existing pieces only: the owner's equipment rows (Duet z21) at the bottom of the viewer's Overview, with no
action; an "Infusion set change" checkbox list in Notifications under "Sensor ending", in the same look (times 3 days
for a 7-day set, 24 hours, 5 hours; the set's days come from the set type in Treatment settings); and under the viewer
settings' "Back to my own data", "Reminders for you about {name}" with the same checkbox lists for that person's
sensor type and set.

### G-125 · Mentor moments before a usual meal; general insights off the main screen (**asked by Guy, 23 Nov 2026, PM-432**)

Guy: insights repeat every day; general ones ("two hours after the meal high/low/in range") belong in the insights list,
not on the main screen all the time, but a recurring pattern should move the person to act before the meal, like a
mentor who prepares them for it. Plan approved 23 Nov (PM-432): behaviour-only words before the meal until the lawyer
answers PM-433; in the app only, no push; all users; patterns below the range never make a moment; 45 minutes before.
No Duet board shows this; built with existing pieces only (a card in the main screen's insights carousel, the "Log
meal" chip of PM-408, the journal opened at a meal):

- Main screen: `rise:*`, `timing:*`, `above:*`, `range_good:*` and `meal_time:*` insights stay on the insights page and
  Overview and leave the main screen. Below the range and specific findings stay.
- One mentor moment a day (`services/api steady_api/moments.py`), from the last 14 days of the person's own records,
  for a usual meal (routine meal times): "look" when that meal is usually followed by a rise above the person's own
  range (used only to choose the meal; the words never say so), "late" for dinners after 21:00 on at least 4 days and
  half the dinners, "log" when that meal was not logged on at least 4 of at least 7 days. Shown from 45 minutes before
  the usual time until 30 minutes after it or until a meal is logged; a look back from 2 to 5 hours after the logged
  meal opens it in the journal. One moment left on two days in a row rests 14 days. Not in fewer nudges, quiet mode,
  "only when I start", or while viewing someone. Product rules, not clinical ones.
- Insight tracking: a change counts once seen on two runs in a row; a topic back within 14 days of going away returns
  quietly with its earlier change time, so a read insight stays read.

### G-126 · Admin app update pushes; "App updates" switch in Notifications (**asked by Guy, 23 Nov 2026, PM-440**)

Guy: an admin should be able to send pushes with text about updates to all users. No Duet board or admin design shows
this. Built with existing pieces only: Admin > App updates on the website (the admin pages' card, field, table and
confirm dialog look): Hebrew and English text (240 characters each), a phone-like preview, the reach now, a confirm
dialog with the number, and the sent list with counts. In the app, an "App updates" / "עדכונים על האפליקציה" row in
Settings > Notifications > What to tell me, on by default; All notifications off, quiet mode and quiet hours withhold
it too, and nothing is sent later. Default on with opt-out is open for the lawyer (PM-441).

### G-127 · Character games (**asked by Guy, 23 Nov 2026, PM-438**)

Guy approved the interactive games mockup (round 3) and asked to build it. The mockup has no rules for coins, prices
or the invitation, so these are product rules, not clinical ones (`services/api steady_api/games.py`):

- Settings > Stedio has three separate switches: Classic Stedio (no outfits or unlocks, games stay), Games and
  Challenges. Unset means on.
- 12 games in four categories (knowledge, arcade, puzzles, movement). They open full screen with the latest reading
  and its age at the top. A reading below the person's own range that is at most 20 minutes old pauses the game with
  "I took care of it, continue"; no treatment text. No range set, no pause.
- Coins: every point a game scores is a coin, with no daily limit (Guy, 23 Nov 2026: "no limit, but I don't want
  anyone to open everything in one day"). The coin count at the top adds the score while the game runs. Today's
  question gives 5 for a right answer and is chosen from the person's logged meal names when one matches. Shop items
  are the character items not yet opened, priced 150 + 75 per place in the list; any item in any order, as many as the
  coins pay for (Guy, 23 Nov 2026: "you just buy what you have coins for"). Habits keep opening items on their own.
  Every end screen has Play again and Back to games.
- Walk: real minutes from the health store (exercise minutes, or minutes at 80 steps a minute or more). 10 minutes
  opens the next item (or gives 10 coins), 20 minutes 10 coins, 30 minutes 15 coins, once a day each.
- The plate's "from your saved meals" round of the mockup was left out (it showed demo meals). The maze shows real
  steps only and does not hold new mazes back.
- Invitation: on the main screen at most once a local day, while today's question is not answered, not while viewing
  someone, in the demo, or below range. One push, once per person, to someone who has never played, from the day after
  joining, between 17:00 and 20:00 local time, not in fewer nudges or quiet mode, not with games off, not after a low
  reading in the last 20 minutes. In-app only push, no WhatsApp.
- Builds without the web view show "Games come with the next update".
- Glucose chase (**Guy, 25 Nov 2026, PM-526**, no mockup: Guy's own description). First person on a street: cartoon
  friends walk ahead with a cartoon meter above the head. Pick a tool first (Insulin, a small cartoon syringe with
  no needle close-up; Sweet drink; High five), then tap the friend to give it to; dragging elsewhere runs left and
  right, and only friends within reach (shown with a gold ring) can be given to. Friends keep walking (Guy, 25 Nov
  2026: choose the tool first, then tap the person, "a bit harder"). Above the range wants insulin, below it a sweet
  drink, in range a high-five or hug. Never an amount, dose or unit. The range is the person's own target range, or
  70-180 mg/dL when none is set; numbers show in the person's unit, and a value's kind follows the number as shown.
  The numbers are made up and never the person's; the start and end screens say real life follows the person's own
  plan with their care team. Levels on the shared store (PM-523): each needs 4 + level helps before time runs out,
  friends walk and sway faster, the reach gets shorter, numbers sit nearer the range edges, and from level 3 the meters lose their
  colours. A right pick is 2 coins (1 after a wrong try, +1 on a streak of 3), a level 5, a wrong pick costs 2 seconds.
  Guy kept the syringe and drink after a softer option was offered. Legal review: PM-527 (needs-lawyer).
- Garden match (**Guy, 25 Nov 2026, PM-524**, "a Candy Crush style game", no mockup). An original match-3: a 7x8 board
  of foods drawn in the app's style, Stedio as the special tile, our own name, jokes, sounds (none) and levels. A swap
  that makes no line slides back and costs no move. 4 in a line make a line tile, an L or T a 3x3 burst, 5 bring Stedio.
  Levels on the shared store (PM-523): goals and move counts are game rules, not clinical numbers. The end card gives
  one general food fact (plate method, whole fruit, fruit counts as carbs, lemon), never an amount.

### G-128 · Breakdown sheet loading and failed read (**PM-442, Guy, 23 Nov 2026**)

The design shows the breakdown sheets with data only. Added states, using existing components: a spinner (accent
colour) while the sheet reads, and the error banner "Couldn't load this list. Check your connection and try again."
with Try again when the read fails and nothing is kept on the phone. A failed read never shows "No meals logged today yet".

### G-129 · A parent's view of their child's app use (**asked by Guy, 23 Nov 2026, PM-444**)

Guy: when a parent views their child's data, Settings should also show statistics of what the child does in the app
(how many times they entered data, which games they played, anything that shows whether the child uses the app). The
design has no such screen. Built with existing parts only (`NavRow`, `Group`, `Segmented`, `NoteBox`, `PushedScreen`):

- Viewer Settings, under "Kids and Teen mode for {name}": the row "{name}'s app use" with "Last activity: today, 15:08"
  under it. Only a confirmed parent of a minor (guardian share) sees it; any other follower has no row (the API answers
  404).
- The screen: 7 days / 30 days; last activity and days with activity; entries the child logged themselves (meals,
  insulin, glucose checks, activity, notes; device and health-store data never counts); conversations with the mentor,
  messages sent and how many out loud; question of the day (days answered) and each game played with how many times.
  A note that conversations stay private.
- Product rules: counts, days and one time only, never a value, a meal's contents or a word of a conversation. Not the
  weekly challenges, the week ring or the sticker book, because the child is told challenges are theirs alone ("Only you
  see them"). Games played before 23 Nov 2026 have no day, so they are not counted in a period.
- States: a spinner while it reads; "Couldn't load this. Check your connection and try again." with Try again.

### G-130 · Support requests in the app, and the admin area (**asked by Guy, 23 Nov 2026, PM-445..448**)

The design has no support or admin screens. Built with existing parts, no new look:

- App, Settings > Help & support: "Report a problem" removed; "Contact support" opens a new request (subject, topic
  chips, urgency segmented control, text with a privacy hint). "My requests" lists the person's requests with status and
  unread count; each opens a conversation in the mentor's message bubbles (person right, support left, system notes),
  with a reply box. A reply to a resolved or closed request opens it again. Pushes from support open the request.
- Website, admin: the admin lands on an Admin hub with cards (Users, Support, Analytics, Demo requests, Clinics, App
  updates, My app). Analytics shows counts only, without demo or admin accounts; every count is exact and the daily charts show each day's value on hover or keyboard focus (PM-468). Support
  lists requests by status, shows the conversation, sets status and priority, answers, and opens a Jira issue with text
  the admin writes. A user's email opens a profile with country (region setting), time zone, phones and browsers, last
  sign-in and a password reset that emails a one-time code.
- Clean-up as in mixmaster-pro: resolved after 5 days without the person's answer to support, closed 2 days later,
  archived 7 days later, deleted a year after archiving.
- No attachments on requests (privacy minimisation).

### G-131 · Simple mode (**asked by Guy, 23 Nov 2026, PM-450**)

The design has no Simple mode. Built with existing parts, no new look:

- A switch "Simple mode" / "מצב פשוט" on the Settings screen, right under Quiet mode, so it is one tap away to turn off.
  Stored with the profile answers as `companion.simple`, like Classic Stedio. Not shown to a child (Kids mode is
  already short) or while viewing someone else.
- While on: the tab bar is Talk, Overview and Settings with the "+" (the Journal tab is hidden). The main screen stays as
  it is apart from the games button and the invitation to play. Every "+" option stays, and the mentor by voice and text.
- Overview shows only the latest reading, the period chooser with time in range, the Insights row and the infusion set
  and sensor rows (shown for any period, since they are about now). No graph, rises, Body, Food, learning days, summary,
  wins card, typical day, trend, pump days or labs and habits.
- Settings keeps every row (privacy, export, deletion and device settings must stay reachable) except My milestones.
  The saved-meal screen drops "View in journal". Insight details keep their own links.
- Nothing is removed: switching it off brings everything back.


### G-132 · A parent's alert about their child's safety concern (**asked by Guy, 23 Nov 2026, PM-453**)

Guy: when a minor's conversation shows a concern (skipping insulin to lose weight, distress), the confirmed parent must
get an email and a message that pops up in the app, with what the child wrote; the child is not told in the chat. The
design has no such dialog. Built with existing parts only (`Dialog`, `AppText`, `Button`):

- The parent's app, on its own screens (not while viewing someone, not under the app lock), opens the newest unread
  alert as a centred dialog: "Something {name} wrote may need your attention", one line on the kind of concern, "What
  {name} wrote" with each message and its day and time, then a note (the mentor encouraged a trusted adult and the care
  team, the child wasn't told, Stedio is not an emergency service and can miss or over-flag, call the local emergency
  number if {name} is in danger now). One button, "I've read it"; the next unread alert follows. The dialog can't be
  dismissed another way.
- It opens when the app opens or comes back, when the push arrives while the app is open (no banner then), and when the
  push is tapped. Quiet mode doesn't hold it back.
- States: a deleted conversation shows "This conversation was deleted."; if marking read fails, the dialog stays.
- Not built: a history of past alerts (the email keeps them), or a call button.

### G-133 · Usage analytics choice (**asked by Guy, 23 Nov 2026, PM-464**)

Guy approved Mixpanel product analytics, opt-in. The design has no analytics choice. Built with existing parts only:

- Onboarding consent step (ONB-01): one more optional checkbox `OptionRow` under the training choice, "Share how I use
  the app" with its sub line; not ticked is a no.
- The re-accept screen (consent-update): the same checkbox once, when the person has not answered yet; it never blocks
  "Agree and continue".
- Settings > Privacy: one more `ToggleRow` in the same group, after Weather.
- Hidden under 18, while viewing someone, and in a build without the Mixpanel token.


### G-134 · Teen engagement (**asked by Guy, 24 Nov 2026, PM-477..483**)

Guy approved all eight ideas of the PM-477 proposal ("את כולן", no coins for adults; a meal photo may stay as a draft;
meal photos on WhatsApp). The design has none of these states. Built with existing parts only:

- Habit coins (PM-478): a toast (existing `toast`, icon sparkle) when a minor earns coins for a logged meal, an
  answered insight or a met challenge. No new screen; the coins go to the existing wardrobe. Never for adults, never
  in Classic or with Games off, never for device-sourced data or for glucose values.
- Teen insight answers (PM-479): on the Overview card line a teen sees at most one insight card a day, with a question
  line and the existing chip row: "That's me", "Not really", "Why?" (opens Talk). New weekly challenge "Answer
  insights on 3 days" in the existing challenge list (💡).
- Meal photo draft (PM-480): the photo preview has a tertiary "Finish later" button (one photo, not in demo or with
  AI off). A draft shows on the Overview card line as a card with "Finish now" and "Discard" chips; it is removed
  with every unlinked photo after a day.
- Parent's cheer prompt (PM-483): when the child logged a meal in the last 6 hours, the parent viewing the child sees
  a card "Meal logged by {person}" with "Send a high-five" and "Not now" chips. Only that a meal was logged; no
  contents, no glucose.
- WhatsApp meal photos (PM-481) and the teen mentor lines (PM-482) have no app UI.

### G-135 · A like on a child's meal and questions on journal rows (**asked by Guy, 24 Nov 2026, PM-486, PM-490**)

Guy asked that a parent can like a meal the child logged, ask about one journal row, and get the child's answer
there. The design has none of these states. Built with existing parts only:

- Like: while viewing someone who shares the journal, a secondary "Like this meal 👍" button under the meal's header card
  in the Journal detail (tertiary "Liked 👍" after); the cheer card on Overview gets a "Like the meal 👍" chip. The
  child sees it in the existing cheer overlay, with "Your meal at {time}" under the words.
- Questions: on any record or glucose row's Journal detail, a card "Ask {name} about this" (viewer) or "Questions about
  this" (the person) with each question, its answer and a text field with a secondary send button.
- Pop-ups: the existing `Dialog` for the person's new question ("Answer" opens the row, "Later") and for the asker's
  new answer ("OK"). A cheer on screen goes first.

### G-136 · Height, weight and period history, medicines as rows (**asked by Guy, 24 Nov 2026, PM-501..503**)

The design has no history list, chart, period screen or medicine rows. Built with existing parts only:

- Height and weight (edit from Settings > Diabetes profile): under the fields, for each of height and weight a chart
  card (headline, the range at the end, a line with dots, first and last date under it; the newest dot filled, like the
  Overview line) once there are two days with a value, then a group heading and a Group of rows (value, "Current" or the
  source, the date with the year at the end edge). Swipe removes an earlier typed value; the current one and a weight
  from a health app are not removable. A note under them.
- Last period: a row after Sex in Diabetes profile, only when sex is female, the latest date as its value. Its pushed
  screen: lead, a date field with an Add button beside it, "Your periods" Group of dates (swipe to remove), a note that
  nothing is predicted.
- Medicines: the "Other medicines" text field became one field per medicine under the same label, with an empty "Add a
  medicine" field last; a comma starts a new row; swipe or clearing removes a row.
- Product rules: a same-day correction replaces that day's value; weights from a health app, one a day (the last).


### G-137 · More nutrients on Overview, choosing the tiles, nutrition targets (**asked by Guy, 24 Nov 2026, PM-506, PM-507**)

The design shows carbs and protein tiles only and has no tile chooser or targets screen. Built with existing parts only:

- Overview > Food today, a day and a period: the same grid3 stat tiles for fat, fiber, calories, sugars, saturated fat
  and sodium (icons drop, sparkle, flame, star, drop, burst), each with the "so far" note, the full-day average and, only
  when the person typed one, a short "Target: …" line. No colour, bar or grade against a target.
- A pencil beside the "Food today" heading opens a sheet of switches (one per tile), saved at once, like Body today.
- Breakdown: each nutrient has its own breakdown; the hero line adds the full target with who set it and since when.
- Settings > Diabetes profile > Nutrition targets: a pushed screen of Groups. Carbs, protein and calories each with an
  amount row and a segmented "a day / a meal" (protein: "a day / per kg"); a "More targets" group (fat, saturated fat,
  fiber, sugars, sodium, a day); a "Who set it" segmented control; footnotes that Stedio never suggests a target.
- Minors: a child sees carbs only; a teen sees no calories, sugars, saturated fat or sodium (tiles and targets).


### G-138 · Search past meals on Log a meal (**asked by Itay via Guy, 25 Nov 2026, PM-517**)

The Meal board shows "Recent meals" only, with no search of earlier meals. Built with existing parts only: Duet x54's
search field (search icon, group fill, accent edge while focused, a clear "×" once something is typed) between the ways
to log and "Recent meals"; while searching, a "Past meals" heading and the same .r rows as Recent (meal, day and time,
carbs), or one secondary line for no match or no server answer. Nothing else on the screen changes.

### G-139 · "Log it again" on a meal's journal detail (**Guy approved, 25 Nov 2026, PM-521**)

The Journal detail board has Edit only. A primary .btn with the plus icon and the existing "Log it again" string
(meal.again_log) sits above Edit on a meal with foods; it opens the usual Check the foods review with the time now.



### G-140 · Game levels, favourite games and the maze countdown (**asked by Guy, 25 Nov 2026, PM-523, PM-525**)

The approved games mockup (round 3) has no levels, no favourites and no timer in the Steps maze. Built in the
mockup's own pieces:

- Levels in Run with Stedio, Brick bounce and Cloud climb: a level pill (`.lvl`, the soft accent chip) next to the game's
  title, a start-level picker (− Level n +) on the start and end cards once a level above 1 was reached, and a level-up
  card over the canvas (the character, "Level n!", a line from a rotating pool, what is new, "+5 coins for the level"),
  gone after two seconds. Runner: each level is 30 s to collect a coin goal (10, +2 a level, at most 36), shown as a
  gold bar under the game meter; reaching it opens the next level at once and clears the obstacles on the way. Faster,
  more rocks and bees, shorter gaps (never under 0.85 s, a jump takes 0.75 s), faster meter drift. The game meter's
  middle zone never changes. Bricks: clearing the wall opens the next one: one more row (up to 8), five patterns in
  turn, two-hit bricks with a thick frame from level 3, a faster ball, a narrower paddle, a life back. Clouds: every
  150 m opens the next level: clouds further apart (gap at most 142 px, a bounce lifts 160 px) and narrower, drifting
  clouds from level 2, grey clouds that break after one bounce from level 4.
- The highest level per game is kept on the server (`games.levels`), so a game starts at it on any device.
- Favourites: a star in the top start corner of each tile's picture (gold when on), and an All / Favorites segmented
  control under the coins line. Favorites keeps the categories and hides empty ones; with none, a line says to tap the
  star. Kept on the server (`games.favorites`).
- Steps maze: a 90-second countdown next to the footprints (⏱️ m:ss, the low colour in the last 10 s). It stops while
  the game is paused for a low reading. Reaching the exit adds a coin for every 10 s left; at zero the round ends with
  "Time's up!" and the footprints collected still count.
- Brick bounce and Cloud climb's "What we learned" now lists only the tips this round's bulbs showed (Guy, 25 Nov 2026:
  the clouds showed an earlier round's tips), or says no bulb was lit.

## Website in Hebrew: app screens (PM-553, 26 Nov 2026)

- Done for "How it works" (PM-555, 26 Nov 2026): the four app screens are retaken in English and Hebrew and chosen by
  page language. Still open: the phones in the mosaic photos show the older English screens in both languages.

### G-141 · Clinic portal role views, visit summaries, team access and summary periods (**asked by Guy, 26 Nov 2026, PM-556..562**)

The clinic portal mockups (PM-275) have one summary page. Guy asked for visit summaries, role views (meals journal,
measurements, targets), per-clinic permissions and a period choice. Built in the portal's own pieces: tabs under the
person's header (Summary, Visit summaries, Meals, Measurements, Targets), shown by the member's permissions and what the
person shared; the period as the existing segmented control above the summary; a Team access page in the side menu with
the members, their access and a permission grid of the templates and profiles; dialogs as the existing portal dialogs.
Not in any design and left for Guy: activity targets are kept and sent in `/nutrition/summary` `activity_targets` but the
app does not show them yet; the app's own targets screen shows a care-team target as the target in use but has no
"set by your clinic" label of its own beyond the existing source.

### G-142 · Website sign-in, admin dashboard and clinic organizations (**asked by Guy, 26 Nov 2026, PM-592..595**)

No mockup covers the website's own sign-in page, the admin dashboard or organizations. Built in the clinic portal's
pieces (side menu, cards, tables, dialogs, segmented filters) with tiles, status pills, row menus and seat bars added in
`apps/web/src/styles/admin.css`. Screenshots shown to Guy before merge. Not designed and left as is: a separate page per
organization manager, seat history, and billing for seats (no prices while on the waiting list).

### G-143 · Sensor and infusion set details sheets from Overview (**asked by Guy, 28 Nov 2026, PM-647**)

The Duet z21 equipment rows on Overview had no screen behind them. Guy asked for a sheet with everything known about
the sensor and the set. Built from the breakdown sheet's pieces (the hero card, grouped rows, section titles, the
loading spinner and retry banner): a hero with the time left (sensor) or the set's day, then rows only for values a
device service reported. Not designed and left as is: no icon per row, no per-source artwork, no link from the sheet to
the device connection screen.

## Personal install links (PM-674, 29 Nov 2026, Guy asked)

Not in the design: the neutral "This link is not active" page shown for the old /get and /install addresses and any
wrong link (built from the /get page's shell: title, lead, one line with hello@stedio.io), and the admin profile's
"Install link" card (built from the profile's existing card, small text and secondary buttons, with the existing
confirm dialog for "New link"). The guide pages lost their sign-up step and gained three "Good to know" lines (install
page link, "only for you", the other phone's steps).

## One meal's own insight (PM-680, 29 Nov 2026, Guy asked)

Not in the design: an insight about a single meal (all other routines need 3 or more). Built from the existing insight
card (title, body, the before/after chart, advice line) with "One meal" in place of "1 of 1" and its own basis line;
no ratio chart. Shown for 48 hours after the meal, never pushed.

## Workouts look-back and coming back to an unanswered question (PM-716, 29 Nov 2026, Guy asked)

Not in the design: the mentor's one follow-up message on a question it could not answer ("About your question
yesterday on your last workout: I found it..."), sent like the other mentor messages (app push with generic lock-screen
words, or WhatsApp check-in). Product windows, not clinical: glucose looked at from the start of a workout to two hours
after it ends, meals in the two hours before, a summary of one kind from 3 workouts with readings, questions kept 4 days,
followed up from the next local day and at least 6 hours later.

## Meal check: one amount, the person's own words, photo-only meals (PM-743, PM-746, 1 Dec 2026, Guy asked)

Not in the design: on a found food, an answered question shown as the answer with a check and "Change"; a last chip
"Something else..." and a small accent link "Not right? Describe it" that open a text field with Cancel and Update; a
"Updating the estimate..." line with a spinner, and a "You said: ..." line. On the photo screen, a tertiary button "Save
photo only, no carbs" under "Finish later", with a footnote. In the journal, "Meal photo / Carbs not counted". All
built from the existing question box, chips, text field, buttons and journal row. Shown to Guy as screenshots before
deploy.

## Save photos to the phone (PM-744)

Not in the design: Settings > Privacy has one more switch, "Also save photos to my phone" / "לשמור תמונות גם בטלפון",
in its own group under the meal-photos choice, with the usual helper line (Guy, 1 Dec 2026). Off unless turned on.
When refused by the phone, a footnote under the switch says how to allow it (same pattern as the weather switch).

## Glucose look-back opens the graph on its reading (PM-749, PM-753, 2 Dec 2026)

Built (PM-749, no new UI): tapping the person's own glucose look-back opens the Overview on the 24 hours that hold the
reading. Not in the design: anything on the graph that says which moment the notice was about. **Decision needed**
(Guy). Proposal: open with the graph's existing tap selection already on the notice's reading (the highlighted band and
the "time · value · source" line under the graph, exactly as when the person taps the graph), no new element; the
person taps elsewhere to move it. Mockups: project files `push-alert-tap-pm753/` (en, he). The alternative, a
permanent marker line on the graph, is new UI and is not proposed.

## Phone app stopped uploading (PM-765, 3 Dec 2026)

Asked by Guy (3 Dec 2026, after MiniMed Mobile was closed on his phone for four hours and Stedio showed only "not
current"). Not in the design: a second form of the existing "Connection lost" banner (same `Banner`, warning tone, same
place on the main screen and Overview) when Stedio's fetch works but the service has had nothing new from the person's
phone for 30 minutes (Tandem 2 hours): title "No new data from {service}" / "אין נתונים חדשים מ-{service}", body naming
the time and the phone app to check (MiniMed, Dexcom, Libre, Tandem), and no button, since nothing on the connection
screen fixes it. One push per episode, no sound, after quiet hours, same as the lost push.

## Weekly injection track: marking a meal's portion (PM-1048, 22 Dec 2026)

The approved "Gap" mockup shows "Portions this week: 9 small of 14, as you marked in meals", and the API counts
`portion` on meals (`injections.portions_week`), but no approved screen lets the person mark a meal's portion as small,
medium or large. The Overview card shows the portions tile only when some meals carry a portion; nothing was added to
the meal flow. A portion choice on the meal review needs a mockup and Guy's approval first.

