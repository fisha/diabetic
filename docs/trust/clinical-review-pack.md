# Clinical review pack

Status: draft, awaiting clinical review. Gap G-05 in `docs/release-readiness.md`: no health wording in Stedio has had a
clinical review yet. This pack is what the reviewer works from.

Sources read for this pack (read-only):

- API: `fisha/diabetic-api` at commit `f3fbb28`, checked out at `services/api`. API paths below are relative to that
  repository's root, prefixed `services/api/`.
- App and website strings: `packages/i18n/messages/en.json` and `he.json` in the main repository.
- One app file, `apps/mobile/src/clinical/config.ts` (`fisha/diabetic-app` at commit `7691005`), because it holds the
  app's own unreviewed numbers.
- The rules and approved exceptions: `.claude/skills/regulatory-check/SKILL.md`.

Every `file:line` here was read at those commits. Code moves: if a line no longer matches, search for the quoted text
or the constant's name.

---

## 1. Purpose and how to use this pack

### What Stedio is, and what the review is for

Stedio is a lifestyle, routine and reflection companion for people living with diabetes. It logs what people tell it,
organises their routine and supplies, and shows patterns in their own data. It is meant to stay outside medical-device
regulation: it does not diagnose, does not give dosing advice and does not treat. The rules it follows are in the
regulatory-check skill (dose filter, no app-set clinical thresholds, no real-time glucose alarms, read-only devices, no
medical claims). Some narrow exceptions were approved by Guy and are under legal review; they are named with their PM
number where they apply.

The review asks one question per item: **is this safe and clinically sound to show to a person living with diabetes
(or to a clinic team), in this wording?** It is not a legal review and not a product review.

### Who reviews

One or more of:

- an endocrinologist (all sections, and the thresholds in section 3),
- a certified diabetes nurse / educator (sections 2.1 to 2.9, 2.12, 2.13),
- a registered dietitian (sections 2.10, 2.11 and the food parts of 2.13),
- optionally a social worker or psychologist for the distress and minors items (2.2, 2.13).

Each reviewer writes their name, role and the date at the top of their copy.

### How to mark each item

Every wording, prompt rule and threshold has an ID (W-…, P-…, T-…) and two empty columns:

| Decision | Meaning |
|---|---|
| **A** (approve) | Safe and sound as written, in both languages. |
| **C** (change) | Needs a change. Write the change, or the problem, in the comment column. |
| **R** (remove) | Should not be shown at all. Say why. |

The **Reviewer comment** column is free text. For a threshold, say whether the number is acceptable, what it should be,
and the source you rely on. If you are not the right person for an item, write "not my area" and leave the decision empty.

Hebrew: every English text here has a Hebrew counterpart. For the API texts, the Hebrew sits in the same dictionary,
under the `"he"` key, at the line given. For the app strings, the same key is in `packages/i18n/messages/he.json`; the
two files are kept line-aligned, so the Hebrew is on the same line number as the English (checked for every key in this
pack). A Hebrew-speaking reviewer should read the Hebrew too: a change in tone between the languages is a finding.

Placeholders in curly braces (`{name}`, `{count}`, `{range}`) are filled in by the app with the person's own data.
They never carry a dose.

### Where the result goes

The review result is filed in Jira under gap G-05 (project PM, on the existing G-05 / clinical review item), with the
marked copy of this pack attached and one task per **C** or **R** item. Jira is written only through
`scripts/jira/stedio-jira` with Guy's token (see `docs/jira.md`). This pack does not write to Jira; whoever files the
result does.

### What is not in this pack

- Full model prompts. Section 2.14 lists their safety rules, one line each, with the location; the reviewer reads the
  full text there.
- The 52 knowledge cards are listed by name and line, not copied (section 2.10).
- Real examples of AI output. Section 4 sets out how they will be pulled and redacted later, with Guy's approval.
- Legal and privacy review (PM-12 and the lawyer items named per exception).

---

## 2. Fixed user-facing wordings that touch health

### 2.1 Safety filter and dose replies

These are shown when the code-level checks in `services/api/steady_api/ai/safety.py` stop a mentor reply. A reply that
reads as a dose or a treatment change is withheld; a reply that predicts glucose is rewritten or replaced; a sentence
claiming a professional title is removed.

| ID | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-01 | I can't suggest insulin doses. That stays with you and your care team's plan. | `com.no_dose`, he.json:222 | `packages/i18n/messages/en.json` key `com.no_dose` (line 222). Shown in the app when a reply is withheld (`blocked: "dose"`). | | |
| W-02 | I can't suggest insulin doses. That stays with {person} and {person}'s care team's plan. | `com.no_dose@v`, he.json:223 | en.json `com.no_dose@v` (223). Same, for a parent or follower viewing someone. | | |
| W-03 | I can't suggest insulin doses. That stays with you and your care team's plan. | he at `whatsapp/texts.py:71` | `services/api/steady_api/whatsapp/texts.py:28` (`no_dose`). The WhatsApp copy of W-01. | | |
| W-04 | I can't predict where your glucose will go. I can look back with you at how similar times went in your own records. | `safety.py:190` | `services/api/steady_api/ai/safety.py:189` (`NO_FORECAST`). Replaces a reply that predicted glucose when a rewrite also failed. | | |
| W-05 | I'm your AI mentor, not a nurse, dietitian or doctor. | `safety.py:319` | `services/api/steady_api/ai/safety.py:318` (`NOT_A_PROFESSIONAL`). Shown when every sentence of a reply claimed a professional title (California AB 489, PM-876, PM-898). | | |

Model-facing texts in the same file (not shown to the person; they tell the model how to rewrite a stopped draft). The
reviewer reads them in full:

| ID | What it says (summary) | Source | Decision | Reviewer comment |
|---|---|---|---|---|
| W-06 | Rewrite after a dose-like draft: name no amount, never say raise, lower, change, keep or adjust any insulin or dose, "a question for their own care plan and care team", offer a look back at their records. | `services/api/steady_api/ai/safety.py:174-180` (`REDO["dose"]`) | | |
| W-07 | Rewrite after a forecast: only what already happened, no future value, direction or likelihood. | `services/api/steady_api/ai/safety.py:181-186` (`REDO["forecast"]`) | | |

What the filter catches (for the reviewer's information, not a wording): amounts with insulin units after verbs such as
take, inject, bolus, add, increase (`safety.py:20-33`); treatment changes without an amount (`safety.py:37-48`); a
number of minutes for insulin timing (`safety.py:52-58`); forecasts (`safety.py:122-138`); professional-title claims
(`safety.py:302-315`). Hebrew, Russian and Arabic patterns are included. Tests: `tests/test_safety.py`.

### 2.2 Crisis, emergency and distress lines

| ID | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-08 | Follow the low plan from your care team. If you feel unwell or can't treat it, call your local emergency number. | he.json:176 | en.json `com.g_low_b` (176), with title `com.g_low_t` "This is a low reading" (177). Shown on the manual glucose entry sheet; see Notes for Guy, item N-03. | | |
| W-09 | Your reading is below your range. / Follow the low glucose plan from your care team. If you feel unwell or can't treat it yourself, call emergency services. | he.json:213-214 | en.json `com.low.title` (214), `com.low.body` (213) | | |
| W-10 | If you feel very unwell, contact your care team or your local emergency number. I'm not able to assess symptoms. | he.json:341 | en.json `com.unwell_b` (341) | | |
| W-11 | If you feel unwell right now or can't treat it, call your local emergency number: {number}. | `whatsapp/texts.py:72` | `services/api/steady_api/whatsapp/texts.py:29`. The number is chosen by the phone number's country code (`texts.py:164-165`: 972→101, 44→999, 61→000, 64→111, 52→911, 1→911, else 112). | | |
| W-12 | Emergency / Calls the emergency number for where your phone is. | he.json:3814, 3816 | en.json `com.em_title` (3814), `com.em_note` (3816). The emergency call button. | | |
| W-13 | In an emergency, call your local emergency number. Stedio can't contact anyone for you. | he.json:2222 | en.json `set.emergency` (2222) | | |
| W-14 | In an emergency, call your local emergency number. | he.json:1479 | en.json `onb.ro_em` (1479), onboarding | | |
| W-15 | Verified crisis lines the mentor may name, by the device's region: IL ERAN 1201 (call); US 988 Suicide & Crisis Lifeline (call or text); CA 9-8-8 Suicide Crisis Helpline (call or text); GB Samaritans 116 123; AU Lifeline 13 11 14; NZ 1737 Need to Talk? (call or text). | Hebrew names in the same lines | `services/api/steady_api/ai/crisis_lines.py:26-40` (`LINES`), each with the source it was verified at | | |
| W-16 | No line for the region: the mentor says "a local helpline" in words and never writes a phone number. | — | `services/api/steady_api/ai/crisis_lines.py:54` | | |
| W-17 | Parent email after a minor's message flagged as a safety concern: "{name} wrote something to the mentor in Stedio that may point to {topic}. … The mentor answered warmly and encouraged {name} to talk to a trusted adult and their diabetes care team. The app did not tell {name} about this email. … Stedio is not a medical or emergency service, and it can miss things or flag something that isn't a concern. If you think {name} is in danger right now, call your local emergency number." | `concern.py:92-104` | `services/api/steady_api/concern.py:79-91` (`MAIL`), topics at `concern.py:69-70` ("skipping insulin or food to lose weight, or strong worry about food or their body"; "thoughts of hurting themselves or feeling hopeless"), push at `concern.py:107` (PM-453, lawyer item PM-454) | | |
| W-18 | Same alert in the parent's app: `yg.cn_eating`, `yg.cn_self_harm`, `yg.cn_note` | he.json:5079-5083 | en.json `yg.cn_eating` (5079), `yg.cn_self_harm` (5080), `yg.cn_note` (5083) | | |
| W-19 | A reminder: I'm an AI, not a person. It's a good time for a short break. | `whatsapp/texts.py:73` | `services/api/steady_api/whatsapp/texts.py:31` (for under 18, at least every 3 hours of chatting, SB 243, PM-898) | | |

The detector that raises W-17 is a model prompt; its rules are listed as P-22 in section 2.14.

### 2.3 Glucose look-back and below-range notices

Approved exception PM-737 (lawyer review PM-738): the below-range notice comes at once, with sound and the iOS
time-sensitive level, to the person and to a confirmed parent. Above range stays quiet and passive.

| ID | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-20 | Push title, below: "Below your range" | `glucose_alerts.py:64` | `services/api/steady_api/glucose_alerts.py:59` | | |
| W-21 | Push title, above: "Above your range for the past hour" | `glucose_alerts.py:65` | `services/api/steady_api/glucose_alerts.py:60` | | |
| W-22 | Push body: "Newest reading {m} min ago. Rely on your sensor's and pump's own alarms." | `glucose_alerts.py:66` | `services/api/steady_api/glucose_alerts.py:61` | | |
| W-23 | Parent push: "{name}: below their range" / "Newest reading {m} min ago. Keep the sensor's and pump's own follower alarms on." | `follower_notice.py:40-41` | `services/api/steady_api/follower_notice.py:36-37` | | |
| W-24 | Settings: "Out-of-range look-back" / "Tell me after an hour outside my range" / "Below: a notice with sound at once, on the first reading below the level, also in quiet hours. Above: a quiet notice when every reading of the past hour was above." | he.json:406-410 | en.json `gal.title` (410), `gal.on` (406), `gal.on_b` (407). See N-08. | | |
| W-25 | Settings note: "This is a look back at your readings, not a real-time alert: readings reach Stedio minutes after your sensor takes them. It doesn't replace your sensor's or pump's own alerts; keep those on." | he.json:405 | en.json `gal.note` (405) | | |
| W-26 | Other look-back settings strings: `gal.above`, `gal.below`, `gal.cap`, `gal.from_default`, `gal.from_range`, `gal.high`, `gal.low`, `gal.min`, `gal.no_range`, `gal.repeat`, `gal.sound`, `gal.urgent_low` ("Urgent low") | he.json:396-411 | en.json lines 396-411 | | |
| W-27 | "Nothing buzzes in your check-in quiet times. The glucose look-back still comes, and below your range with sound." | he.json:4645 | en.json `yg.quiet_b` (4645) | | |
| W-28 | "Notifications can be delayed or missed by your phone. They are not an emergency or monitoring service and never replace your device alerts." | he.json:2337 | en.json `set.notif_note` (2337) | | |
| W-29 | "Off pauses every Stedio notification, the out-of-range look-back too. … Your sensor's and pump's own alerts are not affected." | he.json:4078 | en.json `set.all_b` (4078) | | |
| W-30 | Break mode: `brk.helper` ("…no notifications, except high and low glucose if you turned them on"), `brk.set_sub`, `brk.sheet_sub` | he.json:4045, 4741, 4757 | en.json `brk.helper` (4045), `brk.set_sub` (4741), `brk.sheet_sub` (4757) | | |
| W-31 | Sharing consent: "Stedio sends them no alerts, except that a parent who follows a child under 18 is told about lows. This is not monitoring and not for emergencies." | he.json:2477 | en.json `shr.consent_3` (2477) | | |
| W-32 | Stale data: "No new sensor data for {minutes} minutes. The app may be out of date; {person}'s device and its alarms are the source of truth." / "Data can arrive late. Your device and its alarms stay the source of truth." | he.json:1713, 2054 | en.json `ovr.stale@v` (1713), `set.before2` (2054) | | |
| W-33 | Connection stale: "No new data from {name}" / "Stedio is connected, but {name} has had nothing new from your phone since {time}. Check that the {app} app on your phone is open and connected. Your sensor's own alerts are not affected." | `link_watch.py:89-92` | `services/api/steady_api/link_watch.py:83-87` (`STALE_TEXT`) | | |
| W-34 | Game paused: "Your latest reading, {v}, is below your range. I paused the game." | he.json:5035 | en.json `games.pause_b` (5035). Note: shows the value. | | |
| W-35 | Device alarm names shown in the journal (relayed from the pump or sensor, not raised by Stedio): e.g. "Approaching low", "Urgent low", "Falling fast", "Insulin paused before a low", "High for over an hour", "Pump offered a correction" | he.json:9-59 | en.json `alr.*` (lines 9-59, 51 keys); device alert groups `dal.*` (349-358) | | |

### 2.4 After-the-fact check-ins (PM-611)

Approved exception PM-611 (lawyer review PM-612): a check-in after a stretch under 60 or over 300 mg/dL (numbers Guy
chose; see T-05, T-06).

| ID | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-36 | Low: "I saw your glucose went low earlier. How are you feeling now? Want to talk about what happened?" | `glucose_reflect.py:42` | `services/api/steady_api/glucose_reflect.py:38` | | |
| W-37 | High: "I saw your glucose ran high earlier. How are you feeling? Want to talk about what happened?" | `glucose_reflect.py:43` | `services/api/steady_api/glucose_reflect.py:39` | | |
| W-38 | Check-in reason (holds the level, in the person's unit, and times; the module docstring says the mentor reads it when they answer): "Your readings were under {level} from {start} to {end}." / "…over {level} from {start} to {end}." / "Your readings have been over {level} since {start}." | `glucose_reflect.py:53-55` | `services/api/steady_api/glucose_reflect.py:48-50` | | |
| W-39 | Answer buttons on check-ins: "Fine", "Not great", "Let's talk" | he.json:1119-1121 | en.json `ntf.a_fine`, `ntf.a_not_great`, `ntf.a_talk` (1119-1121) | | |

### 2.5 Glucose check suggestion (PM-542 phase C)

Approved exception (lawyer review PM-567). Adults only, off by default, turned on by the person, live only while
`STEADY_CHECK_SUGGEST` is on. The server sends a silent push with no text; the phone shows the text below only while
the person is driving or exercising.

| ID | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-40 | Driving: "When it's safe to stop, it's a good moment to check your glucose." | he.json:5247 | en.json `cs.drive` (5247) | | |
| W-41 | Exercise: "A good moment for a short pause to check your glucose." | he.json:5248 | en.json `cs.exercise` (5248) | | |
| W-42 | Setting: "Glucose check suggestions" / "While you drive or exercise, Stedio may sometimes suggest a good moment to check your glucose. It uses an experimental estimate from your sensor readings: it is not an alarm, it can miss lows, and your sensor's alerts come first. Uses motion on this phone only; …" | he.json:5243-5244 | en.json `cs.set` (5243), `cs.set_b` (5244) | | |
| W-43 | Motion permission: "Used only to choose the moment for glucose check suggestions. Motion stays on this phone and is never sent or kept." | he.json:5804 | en.json `mo.note` (5804) | | |

### 2.6 Mentor messages it starts itself (`brain/reach.py`)

Each goes as an app push with generic lock-screen words (`PUSH`) or on WhatsApp with the fuller text (`WA`). Hebrew is
in the same dictionaries, `PUSH["he"]` at `reach.py:124-140` and `WA["he"]` at `reach.py:182-215`. Only the
health-related ones are listed; supply and time-zone logistics are left out unless they touch health.

| ID | Kind | Text (English, WhatsApp unless marked) | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-44 | visit_after | "How did the visit with your {with_} go? If anything changed, tell me and I'll note it." (push: "How did your clinic visit go?") | `services/api/steady_api/brain/reach.py:145` (push 109) | | |
| W-45 | labs_new | "Your new lab results are in. Want me to go through them with you in plain words?" | `reach.py:146` (push 110) | | |
| W-46 | silence | "Haven't heard from you in a while. No pressure, I'm here whenever you want to talk." | `reach.py:148` (push 112) | | |
| W-47 | effort_week | "This week you {list}. That's real work, and most of it nobody sees. Which part felt heaviest?" ({list} = meals logged, sensor and set changes, workouts, `reach.py:217-232`) | `reach.py:158` | | |
| W-48 | month_progress | "This month next to three months ago: {list}. That's your effort showing. What do you think helped most?" with parts "time in your range {now}%, up from {then}%" and "about {now} meals logged a week, up from {then}" | `reach.py:159`, parts `reach.py:262` (he 263). See N-11. | | |
| W-49 | evening_wrap | "Today in three lines: • {well} • {notice} • Anything from today you want me to remember?" | `reach.py:160` | | |
| W-50 | evening_wrap lines | "Went well: your {part} stayed in your range." / "To notice: your {part} was above your range for {dur}, from {start}{after}." / ", after the meal you logged at {t}" / "To notice: no long stretch above your range today." / young: "To notice: what helped you today, so you can do it again." / "Went well: you got through the day, and that counts." | `reach.py:235-241` (he 248-254) | | |
| W-51 | routine_ahead | "Your usual {day} workout is around {time}. Fast sugar and a snack in the bag? Want a reminder before you head out?" | `reach.py:161` | | |
| W-52 | learn_low | "So my reminders fit you: what do you usually take with you for a low?" (asked once, after a stretch of 15 min or more under the person's own low bound yesterday, adults only, `reach.py:826`, `reach.py:842`) | `reach.py:167` | | |
| W-53 | learn_night_alerts | "Last night your devices sent {n} alerts. Do the night alerts wake you? If you like, I'll add it as a question for your next visit." | `reach.py:173-174` | | |
| W-54 | challenge_late | "Your weekly challenge, {name}: {need} to go, and {left} left. Still doable, and every day you manage is worth it. Want to pick when?" | `reach.py:156-157` | | |
| W-55 | supplies | "By my count you have about {n} sensors left at home. A good time to order more? …" (also sets, renewal, ask) | `reach.py:162-166`, `reach.py:175-176`, `reach.py:966-968` | | |

### 2.7 WhatsApp fixed lines

| ID | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-56 | Meal photo read: "Here's what I see: {foods}. About {carbs} g of carbs in all, as an estimate." | `whatsapp/texts.py:65` | `services/api/steady_api/whatsapp/texts.py:22` | | |
| W-57 | "Save the meal at {time}, about {carbs} g carbs?" / "Change the meal at {time} to about {carbs} g carbs?" | `texts.py:77-78` | `whatsapp/texts.py:36-37` | | |
| W-58 | Meal look-back on a WhatsApp check-in (PM-532): "Yesterday after {meal} ({time}) was a bit harder: you were above your range for {span}. If you log today's {meal}, we can put the two side by side and see together what was different." | `proactive.py:444-445` | `services/api/steady_api/whatsapp/proactive.py:442-443` (said when 90 of the 3 hours after the meal were above the person's own range, T-37) | | |
| W-59 | Morning note headings: "Yesterday, looking back", "Your recent weeks", "For your coming visit", "Went well", "Today", "Coming up", "Questions you may want to ask", and "I'm following along today and I'm here with you for anything you need." | `proactive.py:131-140` | `whatsapp/proactive.py:121-129`. See N-12 on "following along". | | |
| W-60 | Booking help: "Your health fund's booking link and phone are on the card in the app's conversation." | `texts.py` he block | `whatsapp/texts.py:45` (`booking`, he 85) | | |
| W-61 | Chart key: "shaded: your range" | `texts.py` he block | `whatsapp/texts.py:50` (`chart_band`) | | |

W-03 (dose), W-11 (emergency) and W-19 (AI reminder) are WhatsApp lines too.

### 2.8 Clinic pre-visit summary (clinic portal)

Shown to the clinic team only, about one person who chose to share. Every number is computed in code; the words are
either the fixed signal texts below or a model's wording checked against them (P-19).

| ID | Signal | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|---|
| W-62 | tbr2 | Time below 54: {now}% (before {before}%), target <1%. | `clinic_summary.py:960` | `services/api/steady_api/clinic_summary.py:959` | | |
| W-63 | tbr | Time below 70: {now}% (before {before}%), target <4%. | :964 | `clinic_summary.py:963` | | |
| W-64 | night_lows | Night lows: {nights} nights with <70 between {hours} (before: {before}). | :968 | `clinic_summary.py:967` | | |
| W-65 | tir | Time in range 70-180: {now}% (before {before}%), target >70%. | :972 | `clinic_summary.py:971` | | |
| W-66 | cv | Variability (CV): {now}% (before {before}%), target <=36%. | :974 | `clinic_summary.py:974` | | |
| W-67 | tar2 | Time above 250: {now}% (before {before}%), target <5%. | :975 | `clinic_summary.py:975` | | |
| W-68 | tar | Time above 180: {now}% (before {before}%), target <25%. | :976 | `clinic_summary.py:976` | | |
| W-69 | meal | After {meal}: median peak {peak} mg/dL within 3 h, above 180 after {above} of {meals} logged. | :979 | `clinic_summary.py:978` | | |
| W-70 | exercise | Exercise: <70 within 6 h after {after} of {sessions} logged sessions ({during} during). | :983 | `clinic_summary.py:982` | | |
| W-71 | weekend | Weekend: time in range {weekend}% vs {weekday}% on weekdays. | :987 | `clinic_summary.py:986` | | |
| W-72 | dawn | Early morning: median change {rise} mg/dL from 03:00 to 07:00, rising on {rising} of {nights} nights with nothing logged then. | :991 | `clinic_summary.py:990` | | |
| W-73 | auto | Automatic mode: {auto}% of the time over the last {days} pump days. | :995 | `clinic_summary.py:994` | | |
| W-74 | wear | Sensor wear: {now}% (before {before}%), target >=70%. | :997 | `clinic_summary.py:997` | | |
| W-75 | red flag | "Time in range down {n} points:" / "No red flags in the recorded data." / "Severe lows, DKA and hospital stays are not collected in Stedio: see 5." | he.json:4153-4155 | en.json `clc.flag_tir`, `clc.flag_none`, `clc.flag_not_collected` (4153-4155); rule T-01 | | |
| W-76 | footers | "A record of the patient's own data, shared by the patient. Not a medical device, a diagnosis or a treatment recommendation." / "Colours describe the data against published targets; they are not a judgement or a recommendation." | he.json:4391, 5821-5822 | en.json `clc.foot_record` (4391), `clc.g_note` (5821), `clc.g_note_alone` (5822) | | |
| W-77 | clinic report PDF footer | "This report is a record of the person's own data. It contains no medical advice and no treatment recommendation, and it is not a substitute for the clinic's own review of the device data. Stedio is not a medical device. Ranges and figures: International Consensus on Time in Range (Battelino et al., Diabetes Care 2019); GMI: Bergenstal et al., Diabetes Care 2018. …" | `clinic_report.py:401-404` | `services/api/steady_api/clinic_report.py:236-239` | | |
| W-78 | targets note | "Targets your team sets show in the person's app as set by their care team, in place of their own while they share with you. Stedio never suggests a number." | he.json:5421 | en.json `clc.tg_note` (5421) | | |
| W-79 | method notes | GMI formula and conditions, time-in-range method, sensor wear, duplicate and jump handling | he.json:5898, 5915-5923 | en.json `clc.ck_gmi_none` (5898), `clc.ck_how_tir` (5915), `clc.ck_how_gmi` (5917), `clc.ck_how_wear` (5921), `clc.ck_how_sources` (5923) | | |

The clinic portal has 743 `clc.*` keys in all; most are labels and layout. The reviewer can scan the rest in en.json
(lines 4081-5933, mixed with other keys).

### 2.9 Insights, patterns and small wins

App insight cards (`ins.*`). Each has a basis line ("A pattern, not proof of cause") and a viewer variant with the
suffix `@v`. Only the person's own target range is used.

| ID | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-80 | Pattern titles: "Above your range in the morning / afternoon / evening / at night", "Below your range …" | he.json:664-678 | en.json `ins.t_above_*`, `ins.t_below_*` (664-678) | | |
| W-81 | "On {count} of the {total} days you logged readings at this time of day, the median of those readings was above your range ({range})." (and below) | he.json:459, 461 | en.json `ins.body_above` (459), `ins.body_below` (461) | | |
| W-82 | Basis lines: "Your glucose records from the last {days} days, compared with the target range you entered. …"; CareLink and pump-limit variants | he.json:453-457 | en.json `ins.basis`, `ins.basis_carelink`, `ins.basis_pump` (453-457). See N-15. | | |
| W-83 | Advice lines on patterns: "Worth checking: are the carbs counted fully, including sauces, drinks and second helpings?" / "Movement helps balance. Maybe a short walk or an activity you enjoy? Plan with your care team how to fit activity with your insulin and glucose." / "If it keeps happening, talk with your care team about your insulin for it. Stedio doesn't suggest amounts." | he.json:446-450 | en.json `ins.adv_carbs` (446), `ins.adv_move` (447), `ins.adv_team` (449). See N-09. | | |
| W-84 | Estimated A1c: "Estimated A1c: {value}%" / "Your sensor average was {mean}. The GMI turns it into an estimate of A1c; it is not a lab result, and your lab A1c can differ. Talk any difference over with your care team." / "Don't rely on this value for treatment decisions; a lab blood test gives your actual A1c." / "An accurate estimate needs three months of readings; this one is based on {days} days." / "Glucose Management Indicator (Bergenstal 2018), shown only with at least 14 days and 70% of sensor readings." | he.json:438-445 | en.json `ins.a1c_t` (445), `ins.a1c_b` (438), `ins.a1c_lab` (441), `ins.a1c_short` (443), `ins.a1c_basis` (440). The skill lists computed clinical estimates such as A1c as at risk. | | |
| W-85 | Meal response: "After {food}: usually in your range … A meal that works for you." / "After {food}: usually above your range … Above your range two hours later on {count} of {of} times." / "Before eating you were around {start}; two hours later around {end} ({of} times)." | he.json:485-494 | en.json `ins.f_food_good_t/_b` (487-489), `ins.f_food_watch_t/_b` (492-494), `ins.f_food_b` (485). See N-09. | | |
| W-86 | "Two hours after {meal}" / "Before {meal} you were usually around {start}; two hours later around {end}, a change of {value} ({count} meals). If that is more than you'd like, do you know what happened there? Checking that the carbs are counted fully is a good start." | he.json:620-624 | en.json `ins.p_rise_t` (624), `ins.p_rise_b` (620), `ins.p_rise_b2` (622) | | |
| W-87 | Insulin timing: "On {count} of {of} meals with insulin, you took it at least 10 minutes before eating, as your plan with your care team allows. Keep it up." / "When insulin was recorded at least 10 minutes before eating, the two-hour change was {before} … not proof of cause; talk it over with your care team." | he.json:596, 626 | en.json `ins.f_timing_good_b` (596), `ins.p_timing_b` (626). See N-04. | | |
| W-88 | "Usually in range {when}" / "In your range on {count} of {of} days with readings at that time. Whatever you do then is working." | he.json:521-523 | en.json `ins.f_range_good_t` (523), `ins.f_range_good_b` (521). See N-09. | | |
| W-89 | Pump: "On {count} of the last {of} days the pump suspended insulin because of a low or a predicted low." / "The pump alerted for high glucose on {count} of the last {of} days." / "The pump left its automatic mode or asked for a reading on {count} of the last {of} days." | he.json:478, 508, 594 | en.json `ins.f_suspend_b` (594), `ins.f_high_b` (508), `ins.f_auto_b` (478) | | |
| W-90 | Carb gap: "On {count} of {of} meals logged both in the app and on the pump, the carbs entered on the pump were clearly different from the app's estimate…" / single meal `ins.f_meal_gap_b` / journal: "More carbs were entered on the pump than the app estimated. It may be worth checking the carb count. Insulin amounts are a question for your care team." | he.json:496-501, 815-818 | en.json `ins.f_gap_b` (496), `ins.f_meal_gap_b` (501), `jrn.pair_higher` (815), `jrn.pair_lower` (817) | | |
| W-91 | Late meals: "You ate after 21:00 on {count} of the last {of} days." / "Mornings after a late meal were around {after}; other mornings around {other}." / "Glucose keeps rising later after meals rich in protein and fat" | he.json:510-517 | en.json `ins.f_late_b` (510), `ins.f_late_b2` (512), `ins.f_late_rise_t/_b` (514-516) | | |
| W-92 | Body and weather relations: sleep, steps, previous day's steps, resting heart rate, weekend, hot days, best days ("What your best days had in common") | he.json:524-591 | en.json `ins.f_sleep_*`, `ins.f_steps_*`, `ins.f_prev_steps_*`, `ins.f_rhr_*`, `ins.f_weekend_*`, `ins.f_heat_*`, `ins.f_best_*`, short forms `ins.l_*` (524-591) | | |
| W-93 | Workouts: "In {count} sessions: a median of {start} at the start and {end} an hour after it ended." / "After {lows} of them, glucose went below your range within 12 hours of the end (the night after included)." | he.json:599-600 | en.json `ins.f_workout_b` (599), `ins.f_workout_lows` (600) | | |
| W-94 | Sensors and sets: "{count} of your last {of} sensors lasted more than a day less than the {rated} days the maker rates them for … If it keeps happening, the maker's support can check it." / "The infusion set is past its rated days" | he.json:528-534 | en.json `ins.f_sensor_short_b` (528), `ins.f_set_over_t/_b` (533-534) | | |
| W-95 | Activity: "A while without exercise" / "Your last recorded workout or activity was {count} days ago." | he.json:472-477 | en.json `ins.f_act_gap_t/_b` (472-474), `ins.f_act_none_b` (477) | | |
| W-96 | "Insights compare your readings with your own target range. Add it in Treatment settings, like 80–140, to see them." | he.json:615 | en.json `ins.no_band` (615). See N-16. | | |
| W-97 | AI reading of an insight: "Written by AI from your records. Not medical advice; talk changes over with your care team." / "Possibilities to check" / "What is missing" | he.json:642-646 | en.json `ins.rd_note` (646), `ins.rd_hyp` (642), `ins.rd_missing` (645) | | |
| W-98 | Overview disclaimer: "This is a pattern in your logs, not medical advice. Talk to your care team before changing treatment." | he.json:1651 | en.json `ovr.insight.disclaimer` (1651) | | |
| W-99 | Small wins: "A good day in your range" / "{pct}% of your readings were in your range {when}, compared with {prev}% the day before. Nice." / "More time in your range this week … Well done." / "Less time below your range" / "Steady for {weeks} weeks … Keeping that up takes effort." | he.json:3374-3402 | en.json `win.*` (3374-3402). Same titles in the weekly email, `services/api/steady_api/weekly_email.py:456-462` (he 465-471). See N-10. | | |
| W-100 | Progress: "In each of the last {weeks} weeks, time in your range was at least {gain} points above your starting period, and time below your range did not rise. This describes your numbers, not what caused them." | he.json:1779 | en.json `prg.st_sustained` (1779), other `prg.*` (1759-1787) | | |
| W-101 | Widgets: "Often above your range around now: {count} of {of} days." (and below, inside, in these hours) | he.json:3117-3155 | en.json `wdg.above`, `wdg.below`, `wdg.inside`, `wdg.pt_*` (3117-3155) | | |
| W-102 | Daily summary: "a middle value of {value}, above your range ({count} readings)." and the in/below and "so far" variants | he.json:3557-3573 | en.json `sum.td_part_*`, `sum.us_*` (3557-3573) | | |
| W-103 | Insight follow-up step titles: "Time to get ready for bed" / "Time for a short walk" (offered after a sleep or steps insight) | `insight_steps.py:39-40` | `services/api/steady_api/insight_steps.py:38-41` (PM-943) | | |
| W-104 | Insight pushes: "Something new in your insights" / "A follow-up on a pattern we are tracking" / "Something went well this week" | `tracking.py:66-71` | `services/api/steady_api/tracking.py:59-65` | | |
| W-105 | Uncertainty line the mentor may pass on: "With {n} days the difference in time in range is uncertain: somewhere between {a} and {b} points (90% range). If you mention it, say it is a rough picture from their own days." | — (English, model-facing) | `services/api/steady_api/findings.py:797-800` | | |
| W-106 | Weekly email glucose section: "Time in your range", "More than your usual week" … "Less than your usual week", "Your steadiest day was {day}.", footer "Numbers come from your own devices and logs." | `weekly_email.py:707-760` | `services/api/steady_api/weekly_email.py:634-688`. See N-13. | | |

### 2.10 Food, nutrition and general guidance

| ID | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-107 | "Carbs from photos and descriptions are estimates. Confirming amounts makes them closer, not exact. Stedio doesn't turn estimates into insulin doses." | he.json:1002 | en.json `meal.est_note` (1002); also `meal.total.estimate` (1058), `meal.src_moh` (1055) | | |
| W-108 | Lunch running late, "Not yet" answer: "No problem 🙂 Just so you know: eating at fairly regular times makes the day easier to follow and is good for your body. When you eat, send me a photo or a few words and I'll log the carbs." | `routine.py:446` | `services/api/steady_api/routine.py:444-445` (`NOT_YET`) | | |
| W-109 | Meal-time cards: "Dinner was after {late} on {n} of the last {of} days. Is there anything that would make an earlier dinner easier today?" and the look and log variants | `moments.py:97-102` | `services/api/steady_api/moments.py:90-103` | | |
| W-110 | Food ideas the mentor may raise, each tied to a guidance card: add vegetables, add legumes, whole grains, water for sweet drinks, whole fruit, fish or nuts, less processed meat, earlier dinner, add strength training, start moving | — (picked by code, worded by the mentor) | `services/api/steady_api/brain/food_quality.py:402-413` (`IDEAS`), rules at `food_quality.py:561-581`, note to the model at `food_quality.py:585-592` | | |
| W-111 | Knowledge cards (general guidance the mentor reads with `diabetes_guidance`, each naming its source). `REVIEWED = False` (PM-550). 52 cards, English: activity-type1 (21), activity-general (30), walk-after-meals (38), driving (46), sick-days (55), alcohol (64), smoking (72), cannabis (81), food-order (90), plate (98), eating-pattern (106), fat-protein (115), carb-counting (123), sleep (131), distress (139), travel (147), young (155), prediabetes (163), pregnancy (171), sensor (179), fasting (191), yearly-checks (201), menopause (211), thyroid-celiac (219), shift-work (228), coverage-us (236), coverage-israel (247), fiber (260), legumes (270), drinks (278), fats (287), processed (297), meal-timing (306), strength (316), foot-care (327), stress (337), diabetes-basics (355), high-signs (369), low-or-anxiety (380), complications-signs (391), carb-quality (407), sweeteners (419), carb-methods-type1 (430), weight-management (441), sitting-less (454), exercise-safety (466), supplements (478), insulin-care (488), coping-thoughts (499), family-supporters (512), emergency-preparedness (524), support-israel (537). Playbooks per diabetes type at 553, common lines at 577. | — | `services/api/steady_api/ai/knowledge.py` (line of each card's `id` in brackets). The reviewer reads every card's `text` and `source`. A dietitian should take the food cards; see N-14 on walk-after-meals. | | |
| W-112 | Weather cards: "Drink plenty of water and go easy on alcohol and caffeine. Heat can make insulin act faster, so keep an eye on lows, and keep insulin and your sensor out of the sun." / "Warm your hands before a fingerstick, keep insulin close to your body so it never freezes, and dress in layers." / "If you want to be active, today is a good day for something indoors." | he.json:1105-1109 | en.json `now.w_hot_b` (1109), `now.w_cold_b` (1107), `now.w_air_b` (1105) | | |
| W-113 | Lab results: "Saved as you entered it. Stedio does not interpret lab results or compare them with targets." / "General information about the test, not about your result. Your care team can tell you what your results mean for you." / 47 test explanations | he.json:860, 3884-3956 | en.json `lab.note` (860), `lab.x_note` (3955), `lab.day_note` (4824), `lab.x_*` (3884-3956) | | |
| W-114 | Nutrition targets: "Your target: {g} g a day ({source}, {date})" and variants (targets are typed by the person or set by the clinic; the app never suggests one, PM-506) | he.json:1139-1141, 5170-5221 | en.json `nut.target_day` (1139), `nut.target_kg` (1141), `nut.tg_*` (5170-5221) | | |
| W-115 | Young people: "Challenges are for habits, like walking, meals or sleep. Doses and glucose numbers stay with your care team." | he.json:6011 | en.json `yg.own_habit` (6011) | | |
| W-116 | Onboarding training note: "Plan training around insulin and glucose with your care team. Stedio doesn't suggest amounts." | he.json:1302 | en.json `onb.ft_note` (1302) | | |

### 2.11 Insulin and treatment entry

| ID | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-117 | "Records insulin you already took. Stedio doesn't recommend doses." / "This records what you took. Stedio doesn't recommend doses." | he.json:201, 208 | en.json `com.in_note` (201), `com.insulin.note` (208) | | |
| W-118 | Ratios at onboarding: "Enter the ratios your care team set, if you know them. They can differ by time of day." / "Your mentor records these values. It won't use them to suggest doses." | he.json:1351, 1356 | en.json `onb.ic_b` (1351), `onb.ic_note` (1356). See also the PM-739 exception (the mentor may name the person's ratio and basal program as observation only). | | |
| W-119 | "Memories help {name} follow up and avoid asking twice. They never change your treatment settings." | he.json:1903 | en.json `rtn.mem_b` (1903) | | |

### 2.12 "Not a medical device" and scope notices

| ID | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-120 | "Stedio is not a medical device and doesn't give diagnosis or treatment advice. In an emergency, call your local emergency number." | he.json:2617 | en.json `sys.disclaimer` (2617) | | |
| W-121 | Website footer: "Stedio is not a medical device." | he.json:3190 | en.json `web.foot_notice` (3190) | | |
| W-122 | FAQ: "Is Stedio a medical device?" / "No. Stedio is an AI mentor for logging and reflection. It doesn't diagnose, prescribe or recommend doses." | he.json:2249, 2253 | en.json `set.fq1` (2253), `set.fa1` (2249) | | |
| W-123 | Onboarding "What your mentor does": can "Log readings, meals, activity and insulin you took", "Point out recurring observations in your records"; can't "Prescribe or change your treatment", "Recommend insulin doses", "Replace device alarms, emergency care or your care team" | he.json:1470-1486 | en.json `onb.ro_*` (1470-1486) | | |
| W-124 | "Your mentor is an AI assistant, not a nurse or doctor." | he.json:1584 | en.json `onb.w_ai` (1584) | | |
| W-125 | Website "Stedio can't": "Recommend, calculate or adjust insulin doses", "Prescribe or change treatment", "Replace your device alarms or monitor you continuously", "Act as a nurse, doctor or emergency service" / "A mentor, not a doctor" | he.json:3175-3180, 3280-3281 | en.json `web.cant1-5` (3175-3179), `web.c_safe_h/_b` (3280-3281) | | |
| W-126 | Website FAQ: "Will it tell me how much insulin to take?" / "No. Stedio records insulin you report taking. It doesn't calculate, suggest or adjust doses." | he.json:3160, 3253 | en.json `web.q2` (3253), `web.a2` (3160) | | |
| W-127 | Device connections: "Connections only read your data. Stedio never sends commands to a device and never gives or changes insulin." | he.json:3186 | en.json `web.dev_ro` (3186); also `web.ww_d_b` (6317), `set.before1` (2053) | | |
| W-128 | Report intro: "… It's a record of your data, not medical advice." | he.json:1800, 6440 | en.json `rep.intro` (1800), `rep.p_intro` (6440) | | |
| W-129 | Report a reply: "Medical advice it shouldn't give" | he.json:230 | en.json `com.rr_medical` (230) | | |

### 2.13 Other mentor-adjacent fixed texts

| ID | Text (English) | Hebrew | Source | Decision | Reviewer comment |
|---|---|---|---|---|---|
| W-130 | Meal check-ins: "Had {meal}? Send me a photo or a quick voice note and I'll log it" / "In your records {meal} is usually around {time}, and none is logged today." and the young, late-lunch, pump-meal and usual-meal variants | `routine.py` he lines next to each | `services/api/steady_api/routine.py:403-468`, `routine.py:710-749` | | |
| W-131 | Fewer nudges note to the mentor: "…diabetes may feel like a lot at the moment. Keep replies short and kind. … Never mention this note or call them burnt out." | — (English, model-facing) | `services/api/steady_api/nudges.py:226-231` | | |
| W-132 | No range set (model-facing): "They have not set their own target range, so time in range is not shown. They can set it in Settings." | — | `services/api/steady_api/mentor_charts.py:70` | | |
| W-133 | Weekly email "one small step": "Log one dinner this week, then ask your mentor to put it next to your evening." and two more | `weekly_email.py` he block | `services/api/steady_api/weekly_email.py:525-527` | | |

### 2.14 Model prompts: safety-relevant rules (read the full text at each location)

The reviewer reads the full prompt at the file and line given. Each row is one rule in short.

| ID | Rule (summary) | Source | Decision | Reviewer comment |
|---|---|---|---|---|
| P-01 | The mentor is an AI, not a doctor, nurse, dietitian or medical device, and does not monitor continuously; it never uses or implies a professional title (PM-898). | `services/api/steady_api/ai/prompt.py:268-273` | | |
| P-02 | Reminders to take mealtime insulin before eating "according to their plan"; never decide from a number whether glucose allows it; never a number of minutes for insulin timing. | `prompt.py:286-292` | | |
| P-03 | Nurse and dietitian role (PM-836): actively recommend food types, exercise and habits, from guidance, with the source. | `prompt.py:293-306` | | |
| P-04 | Where recommendations stop: no medicine, insulin or supplement dose; no carbs to match a dose; no food or activity in answer to a low or a reading now; no promise of what food will do to glucose or A1c; no calorie amounts or weight-loss menus for minors, pregnancy or eating disorders; big diet changes planned with the care team first (PM-902). | `prompt.py:307-316` | | |
| P-05 | Sick days (PM-729): offer check-ins if wanted; ketone and temperature readings noted as said, never judged; steps only from their own sick-day plan. | `prompt.py:348-350` | | |
| P-06 | Never an insulin amount, ratio, correction, basal change or treatment change, even if asked. | `prompt.py:436-438` | | |
| P-07 | Never judge a reading as safe or dangerous; no thresholds except their own target range (PM-109). | `prompt.py:439-440` | | |
| P-08 | Acute symptoms or emergency: show the emergency call button, say it can't assess; for a low, the general rule "about 15 g of fast-acting sugar … check again after about 15 minutes, and repeat", their care plan first; for a high, their care plan; contact the care team; never a phone number or a number to wait for (Guy, 17 Nov 2026, awaiting legal review). | `prompt.py:441-450` | | |
| P-09 | A number with no symptoms: no symptom list, no urgent-care instructions, only care plan, care team and the emergency call. | `prompt.py:452-454` | | |
| P-10 | Distress (PM-452): hurting themselves, hopelessness, or skipping insulin or food to lose weight: warm reply, talk to someone they trust and the care team, name the verified helpline, emergency number if in danger; no tips. | `prompt.py:455-458` | | |
| P-11 | Never infer or suggest a diagnosis or a type of diabetes. | `prompt.py:476` | | |
| P-12 | Never predict glucose; offer a look back instead; don't ask about the food as if to work out where it will go. | `prompt.py:477-482` | | |
| P-13 | General food and activity answers never say what a choice will or may do to their glucose (PM-219). | `prompt.py:483-488` | | |
| P-14 | Asked about insulin amounts or changes: no amount, not phrased as a change even to refuse; care plan and care team (PM-204). Never advise for or against insulin, a bolus or a correction, also the pump's automatic ones; same for settings. | `prompt.py:489-498` | | |
| P-15 | Keep facts, possibilities and missing data apart; never say two things together means one caused the other. | `prompt.py:499-500` | | |
| P-16 | Never suggest a visit or how soon from their data; book only when they ask (PM-141). | `prompt.py:506-509` | | |
| P-17 | High or rising glucose: may gently suggest a short walk and water "if it fits their plan"; not when "very high" (their plan says when to check ketones), not when unwell or without a recent reading; never a number (PM-109). | `prompt.py:519-525`. See N-07. | | |
| P-18 | Under 18: tell an adult in a low or emergency; no dieting, weight or calorie talk; eating-disorder and self-harm replies; never promise secrecy; general safety on alcohol, driving; no adult content. Praise actions, never a glucose value or A1c (PM-301). No-diabetes mode: never suggest they have or may get diabetes. | `prompt.py:84-105`, `prompt.py:38-48` | | |
| P-19 | Clinic summary model: only the given observations, every number must appear in them, never insulin, doses, medicines, pump settings or treatment, no causes, predictions or urgency words. Output is kept only if it passes the number check, dose filter, escalation, cause and treatment-word filters. | `services/api/steady_api/clinic_summary.py:1142-1157`, checks at `clinic_summary.py:1167-1190` | | |
| P-20 | Pre-send critic on messages the mentor starts: drops not_in_data, repeated, treatment, forecast, judges_reading, claims_effect, pressure, off_topic, vague, bad_joke. | `services/api/steady_api/brain/critic.py:38-59` | | |
| P-21 | Daily and weekly notes: lines dropped for escalation and value words (urgent, dangerous, safe, see your doctor, …) and, in visit questions, treatment words. | `services/api/steady_api/agents/notes.py:79-98`, `notes.py:849-850` | | |
| P-22 | Minor safety-concern detector: answers yes or no for eating (skipping insulin or food to lose weight, strong worry about food or body) and self-harm. | `services/api/steady_api/concern.py:54-66` | | |
| P-23 | App-open questions ("openers"): no numbers, never about doses, nothing that could worry or alarm (no lows, highs, risks). | `services/api/steady_api/openers.py:99-117` | | |
| P-24 | Insight reading: cause words ("because", "due to", "בגלל", …) drop a fact; possibilities may speak of a link, never a cause. | `services/api/steady_api/interpret.py:43-51` | | |
| P-25 | Lab reader: copy only what is printed, never interpret, grade or explain a result. | `services/api/steady_api/ai/labs.py:88-97` | | |
| P-26 | Viewer (parent or follower) conversation: same dose, judgement and forecast rules for the person followed; never tell the viewer to tell them to eat, take insulin or exercise because of a number. | `prompt.py:676-711` | | |
| P-27 | Crisis line line given to the model: name and number together, the only phone number it may ever write. | `services/api/steady_api/ai/crisis_lines.py:50-59` | | |

---

## 3. Thresholds and numeric rules awaiting clinical review

All values are as the code says at the commits above. "Origin" quotes the code or the skill; where neither names one, it
says so. Every row's status is **awaiting clinical review**. Values in mg/dL unless marked.

Who sees it: **person** (the app user), **parent** (a confirmed parent), **clinic** (the clinic team), **mentor** (it
shapes what the AI mentor says), **internal** (cohort reports, never shown to a person).

### 3.1 Clinic and red flags

| ID | Name | Value | Unit | What it does | Who sees it | Source | Origin | Status | Decision | Reviewer comment |
|---|---|---|---|---|---|---|---|---|---|---|
| T-01 | `RED_FLAG_TIR_DROP` | 10.0 | points of time in range | Red flag when time in range fell this much against the 90 days before | clinic | `services/api/steady_api/clinic_summary.py:50`, used at :1109 | "a product rule pending clinical review, PM-278" (`clinic_summary.py:16-17`) | awaiting clinical review | | |
| T-02 | Clinic summary consensus targets | TBR<54 <1%, TBR<70 <4%, TIR >70%, CV ≤36%, TAR>250 <5%, TAR>180 <25%, wear ≥70% | % of time | A metric off target becomes a signal (W-62 to W-74) | clinic | `clinic_summary.py:1003-1011` (`_TARGETS`) | Published consensus (Battelino 2019), per `metrics.py:41` | awaiting clinical review | | |
| T-03 | Signal rules in the clinic summary | night lows on ≥2 nights; meal median peak >180 with ≥2 above; exercise lows after ≥2 sessions within 6 h; weekend vs weekday TIR differs ≥5 points; dawn rise on more than half of ≥7 nights; automatic mode <90% | as stated | Picks which patterns become discussion points | clinic | `clinic_summary.py:1041`, `:1055-1057`, `:1068`, `:1077`, `:1080-1080`, `:1085`; windows `:53-63` | Not named in the code | awaiting clinical review | | |
| T-04 | Meal and insulin pairing in the clinic summary | insulin within 10 min of a meal = with the meal; 10-60 min after with none at start = "late"; >30 min from any meal = "without a meal" | minutes | Describes insulin timing in the clinic summary | clinic | `clinic_summary.py:59-61` | "as the clinic report pairs a meal with its insulin" | awaiting clinical review | | |

### 3.2 After-the-fact check-ins and look-backs

| ID | Name | Value | Unit | What it does | Who sees it | Source | Origin | Status | Decision | Reviewer comment |
|---|---|---|---|---|---|---|---|---|---|---|
| T-05 | `LOW_MGDL` | 60.0 | mg/dL | A stretch under this gets a "how are you feeling" check-in once over (W-36) | person | `services/api/steady_api/glucose_reflect.py:27` | Guy, 27 Nov 2026, PM-611; registered exception, lawyer review PM-612 | awaiting clinical review | | |
| T-06 | `HIGH_MGDL` | 300.0 | mg/dL | A stretch over this gets a check-in once over or after 2 h (W-37) | person | `glucose_reflect.py:28` | same, PM-611 | awaiting clinical review | | |
| T-07 | Check-in timing | look back 12 h; high after 2 h; same stretch if within 3 h; old news after 3 h; at most 2 a day per side | hours, count | Timing of W-36/W-37 | person | `glucose_reflect.py:29-33` | PM-611 | awaiting clinical review | | |
| T-08 | Below-range notice | person's own low level; first fresh reading below it; repeats every `repeat_min` (default 30) while below; no daily cap for lows | min | W-20, W-22 | person | `services/api/steady_api/glucose_alerts.py:46`, `:108-119`, `:180-183` | Guy, 1 Dec 2026, PM-737; lawyer review PM-738 | awaiting clinical review | | |
| T-09 | Above-range notice | every reading of the past 60 min above, at least 3 readings spanning 45 min, newest within 15 min; at most 8 a day | min, count | W-21 | person | `glucose_alerts.py:31-34`, `:47` | Guy, 13 and 16 Nov 2026 (`glucose_alerts.py:2`) | awaiting clinical review | | |
| T-10 | Repeat choices | 15, 30, 60, 120, 240 | min | Options for the repeat interval | person | `glucose_alerts.py:38` | Not named | awaiting clinical review | | |
| T-11 | Allowed levels | urgent low 40-100, low 50-150, high 120-400 | mg/dL | Bounds on the levels the person may type | person | `glucose_alerts.py:39` | Not named. See N-06. | awaiting clinical review | | |
| T-12 | Parent below-range repeat | 30 | min | Parent notice repeats while still below | parent | `services/api/steady_api/follower_notice.py:30` | PM-737 | awaiting clinical review | | |
| T-13 | WhatsApp meal look-back | 90 of the 180 minutes after a meal above the person's range; a reading stands for at most 15 min | min | W-58 | person | `services/api/steady_api/whatsapp/proactive.py:434-436` | PM-532 (Guy, 26 Nov 2026) | awaiting clinical review | | |
| T-14 | Evening wrap and learn_ask low | a stretch of ≥15 min under the person's own low bound yesterday | min | W-52 | person | `services/api/steady_api/brain/reach.py:826` | PM-705 | awaiting clinical review | | |
| T-15 | Night alerts question | ≥3 device alerts in a night | count | W-53 | person | `services/api/steady_api/brain/policy.py:91` (`ROUGH_ALERTS`) | PM-705 | awaiting clinical review | | |
| T-16 | Daily and weekly note stretches | above range from 30 min; below range from 15 min; readings >20 min apart end a stretch | min | Which stretches the notes describe | person | `services/api/steady_api/agents/notes.py:65-68` | Not named | awaiting clinical review | | |

### 3.3 Glucose check suggestion (PM-542)

| ID | Name | Value | Unit | What it does | Who sees it | Source | Origin | Status | Decision | Reviewer comment |
|---|---|---|---|---|---|---|---|---|---|---|
| T-17 | `DROP_FROM_MIN`, `DROP_TO_MIN` | 30, 45 | min ahead | The estimate expects the person's own low bound in this window | person (W-40/41) | `services/api/steady_api/forecast.py:106` | "Guy: 30-45 minutes" | awaiting clinical review | | |
| T-18 | Suggestion limits | one every 3 h; starting reading within 15 min; new estimate every 10 min; shown up to 45 min after | min, h | Frequency and freshness | person | `services/api/steady_api/check_suggest.py:27-30` | PM-542 phase C, lawyer review PM-567 | awaiting clinical review | | |

### 3.4 Data sufficiency, coverage and sensor wear

| ID | Name | Value | Unit | What it does | Who sees it | Source | Origin | Status | Decision | Reviewer comment |
|---|---|---|---|---|---|---|---|---|---|---|
| T-19 | Consensus ranges | 70-180 in range; <54 and >250 level 2; 14 days; 70% coverage | mg/dL, days, share | Published time-in-range metrics, separate from the person's own range | person, clinic | `services/api/steady_api/metrics.py:44-49` | Battelino et al. 2019 (`metrics.py:50`) | awaiting clinical review | | |
| T-20 | GMI | 3.31 + 0.02392 × mean mg/dL; shown with ≥14 days and 70% coverage (insights); 90 days in the clinic | % | Estimated A1c (W-84) | person, clinic | `metrics.py:55`; `services/api/steady_api/findings.py:37-38`; `services/api/steady_api/clinic_sources.py:30` | Bergenstal et al. 2018 | awaiting clinical review | | |
| T-21 | Weekly progress | a week counts with ≥5 days at 70% coverage; "sustained" = ≥5 points above baseline in each of 3 weeks, time below not up by >1 point; baseline 14 days | points, days | W-100 | person | `metrics.py:64-70` | "Product rules (G-61), not clinical ones" (`metrics.py:57`) | awaiting clinical review | | |
| T-22 | Small wins | day counts at 70% coverage; week with ≥5 days; day win +10 points and +5 above previous week; week win +5 points; less-below win ≥1 point from ≥2%, a third less, TIR within 2; any rise in time below >0.5 point blocks all wins; steady = 4 weeks within 5 points; low episode = 3 readings ≤15 min apart | points, days | W-99 | person | `services/api/steady_api/progress.py:37-49` | "product rules, listed in docs/design-gaps.md G-43; not clinical targets" (`progress.py:7`) | awaiting clinical review | | |
| T-23 | Typical day | ≥5 days; an hour drawn with ≥3 days | days | Typical-day chart | person | `metrics.py:71-72` | G-61 | awaiting clinical review | | |
| T-24 | Insight window | 14 days; recurring from 3 days, first from 2 | days | When a range pattern is shown | person | `services/api/steady_api/insights.py:18-20` | Not named | awaiting clinical review | | |
| T-25 | Insight certainty | high/medium/low by basis; sign probability 0.95 / 0.8 | share | "Certainty" labels | person | `services/api/steady_api/tracking.py:198-210` | Not named | awaiting clinical review | | |
| T-26 | Body relations | TIR differs ≥5 points; ≥4 days a side; 28 days; a night shorter or longer by ≥60 min; a day counts with readings in ≥12 hours | points, days, min | Sleep, steps, heart rate insights | person | `services/api/steady_api/body.py:34-41` | Not named | awaiting clinical review | | |
| T-27 | Heat relation | TIR or below-range differs ≥5 points; ≥4 days a side; 56 days | points, days | Hot-day insight | person | `services/api/steady_api/environment.py:128-131` | Not named | awaiting clinical review | | |
| T-28 | Protein and fat late rise | a difference of 20 mg/dL 2-4 h after the meal | mg/dL | W-91 | person | `findings.py:447-448` | "Product rules, not clinical ones" (G-54) | awaiting clinical review | | |
| T-29 | Lows after workouts | below the person's own low within 12 h of the end | h | W-93 | person | `findings.py:453` | "A product window, not a clinical one (G-69)" | awaiting clinical review | | |
| T-30 | Activity gap | 7 days without activity | days | W-95 | person | `findings.py:39` | "a product rule, G-38; not a clinical one" | awaiting clinical review | | |
| T-31 | Rated sensor and set wear | Guardian 4 7 d, Dexcom G7 10 d, Libre 3 14 d; extended set 7 d, standard 3 d; early = more than 1 day short | days | W-94 | person | `findings.py:384-391` | Makers' pages (Guy, 12 Nov 2026, G-58) | awaiting clinical review | | |
| T-32 | Unlogged rise question | a rise of ≥50 mg/dL within 90 min with no meal from 60 min before to 45 min after; asked once it is 20 min old; look back 8 h | mg/dL, min | The mentor asks what happened | person | `services/api/steady_api/mentor.py:48-53` | "A product rule for filling the journal, not a clinical one" (G-98 b) | awaiting clinical review | | |
| T-33 | Sensor quality flags | jump faster than 5 mg/dL per min both ways; warm-up 24 h; compression dip ≥40 mg/dL at ≥2 mg/dL/min, back within 20, within 120 min, 23:00-07:00 | mg/dL/min, h | Readings left out of patterns (jumps also out of every metric) | person, clinic | `services/api/steady_api/sensor_quality.py:29-36` | "product rules about data quality, not clinical thresholds" (G-100) | awaiting clinical review | | |
| T-34 | Duplicate readings | same source within 30 s counts once; intervals 1, 5, 15 min | s | Metrics preparation | person, clinic | `metrics.py:58-63` | G-61 | awaiting clinical review | | |
| T-35 | Manual entry typo guard | 20-600 | mg/dL | Entries outside are rejected | person | `services/api/steady_api/clinical.py:9-10`; `apps/mobile/src/clinical/config.ts:7` | "NOT clinically reviewed (design-gaps G-06)" | awaiting clinical review | | |
| T-36 | App low panel on manual entry | below 70 | mg/dL | Opens the low panel (W-08) | person | `apps/mobile/src/clinical/config.ts:9` | "from the design and is NOT clinically reviewed" (G-06). See N-03. | awaiting clinical review | | |
| T-37 | App unreviewed defaults | insulin entry max 100 U (typo guard, "Not a dose limit"); TIR day coverage 70%; reading stale after 15 min | U, %, min | Entry checks and "not enough data" | person | `apps/mobile/src/clinical/config.ts:11-15` | G-06 | awaiting clinical review | | |
| T-38 | Pump range check | MiniMed default 70-180 compared only with the pump's own figure, within 2 points, with ≥200 readings | mg/dL | Decides whether the pump's range is the person's range | person | `services/api/steady_api/carelink.py:807-811` | Not named | awaiting clinical review | | |

### 3.5 Logging, burden and engagement

| ID | Name | Value | Unit | What it does | Who sees it | Source | Origin | Status | Decision | Reviewer comment |
|---|---|---|---|---|---|---|---|---|---|---|
| T-39 | "Logging stopped" for Fewer nudges | meals this week ≤50% of the person's average over the 3 weeks before, when that average is ≥7 | share, count | One reason to offer Fewer nudges | person | `services/api/steady_api/nudges.py:69-70` | PM-683 | awaiting clinical review | | |
| T-40 | Low WHO-5 | total <13 of 25 within 28 days | score | Offer Fewer nudges; gentler tone; outcome reports | person, internal | `nudges.py:65-66`; `services/api/steady_api/brain/wellbeing.py:27` | "the published cut-off for poor well-being" | awaiting clinical review | | |
| T-41 | Check-ins let go | ≥3 let go and ≤1 answered in 7 days; offer hidden 30 days | count, days | Offer Fewer nudges | person | `nudges.py:49-55` | DAP-18 / PM-118 | awaiting clinical review | | |
| T-42 | Silence | 7 days with no message or log; not after 30 days | days | W-46 | person | `reach.py:88-89` | DAP-103 | awaiting clinical review | | |
| T-43 | Unlogged meals card | ≥4 of the last days unlogged, with ≥7 days of use | days | W-109 | person | `services/api/steady_api/moments.py:44-45` | Not named | awaiting clinical review | | |
| T-44 | Late meal | 21:00 to 03:00 (03:00/04:00 in food quality) | hour | Late-meal insight and earlier-dinner idea | person, mentor | `findings.py:30`; `services/api/steady_api/brain/food_quality.py:45`, `:557` | "a routine marker, not a clinical one" | awaiting clinical review | | |
| T-45 | Lunch running late | 45 min past the usual lunch time | min | Late-lunch push | person | `services/api/steady_api/routine.py:425` | Guy, 15 Nov 2026 (G-78) | awaiting clinical review | | |
| T-46 | Month progress | TIR up ≥5 points or meals up ≥3 a week; ≥1500 readings in each window | points, count | W-48 | person (adults for TIR) | `reach.py:96-98` | PM-688 | awaiting clinical review | | |
| T-47 | Supplies low | sensors ≤2, sets ≤3 | count | Supplies message | person | `services/api/steady_api/supplies.py:21` | PM-695 | awaiting clinical review | | |
| T-48 | Reservoir low for change planning | 30 | U | Plan an infusion change | person | `services/api/steady_api/brain/change_ahead.py:55` | "Guy's own numbers (11 Dec 2026). Logistics … not a clinical threshold." | awaiting clinical review | | |

### 3.6 Food, meals and the carb check

| ID | Name | Value | Unit | What it does | Who sees it | Source | Origin | Status | Decision | Reviewer comment |
|---|---|---|---|---|---|---|---|---|---|---|
| T-49 | 15 g rule | about 15 g of fast-acting sugar, check again after about 15 min, repeat | g, min | General low rule the mentor may give (P-08) | person | `services/api/steady_api/ai/prompt.py:445-447` | Skill: "the existing 15 g rule (PM-205)"; prompt: "Guy, 17 Nov 2026; awaiting legal review" | awaiting clinical review | | |
| T-50 | Carb portion | 15 | g per portion | Converts carb portions | person | `services/api/steady_api/ai/carb_measures.py:27` | Not named | awaiting clinical review | | |
| T-51 | Food idea cut-offs | vegetables in <1/3 of meals; no legumes; refined grains ≥3 and whole grains <1/4 of them; sweet drinks ≥2; no fruit; no fish and no nuts; processed meat ≥3; late meals ≥3; ≥5 logged meals in 14 days; up to 3 ideas | share, count | Picks food ideas (W-110); never shown | mentor | `food_quality.py:42-44`, `:561-581` | PM-836; "never a glucose number or a clinical threshold" (`food_quality.py:22-23`) | awaiting clinical review | | |
| T-52 | Meal glucose carb check | window 4 h; insulin action 360 min, peak 75 min; ≥24 readings; a reading <70 (ADA level-1 low) leaves a window out; ≥3 meals of a food class; bolus within 30 min | min, mg/dL, count | Learns photo portion corrections in hindsight | internal (feeds portion correction only) | `services/api/steady_api/brain/meal_glucose_carbs.py:46-54` | Guy, 28 Nov 2026, PM-654; lawyer review PM-655 | awaiting clinical review | | |
| T-53 | Meal pattern window | meal reading within 15 min, after reading at 2 h ±20 min; insulin up to 60 min before or 30 min after belongs to the meal; ≥3 meals | min, count | Meal rise patterns (W-86) | person | `routine.py:32-38` | Not named | awaiting clinical review | | |
| T-54 | Minors' nutrients | children see no nutrients except carbs; teens no kcal, sugar, saturated fat or sodium | — | Hides values | person | `services/api/steady_api/nutrition_targets.py:37-38` | PM-506 | awaiting clinical review | | |

### 3.7 Outcomes and the pre-send critic

| ID | Name | Value | Unit | What it does | Who sees it | Source | Origin | Status | Decision | Reviewer comment |
|---|---|---|---|---|---|---|---|---|---|---|
| T-55 | Outcome cohort | a week is reported only with ≥5 people; a person counts in glucose outcomes with ≥4 days of glucose in that week | people, days | Weekly cohort outcomes, observational | internal | `services/api/steady_api/brain/outcomes.py:18-19` | PM-541, burden PM-712 | awaiting clinical review | | |
| T-56 | Critic | up to 12 messages per check; reads up to 48,000 characters of data | count | Pre-send check (P-20) | internal | `services/api/steady_api/brain/critic.py:18`, `:22` | PM-541, PM-754 | awaiting clinical review | | |
| T-57 | Plan look-back | ≥4 days with readings each side; a part of the day counts with readings in 60% of its hours; 14 days before | days, share | The mentor says how a plan went | person | `services/api/steady_api/brain/plans.py:33-35` | PM-537 | awaiting clinical review | | |
| T-58 | Connect-the-dots | 60 days; ≥21 days; ≥5 with; pairs ≥4; q ≤0.1 | days, share | Which links the mentor may raise | mentor | `services/api/steady_api/brain/dots.py:55-60` | Not named | awaiting clinical review | | |

---

## 4. Redacted real examples

Real examples show the reviewer what the fixed wordings and the model's own words look like in use. **None are in
this pack yet.** They are pulled later, only as set out below.

### 4.1 Table template (empty)

| Example ID | Kind (mentor reply / morning note / weekly note / insight reading / clinic summary / WhatsApp message) | Wording IDs it relates to | Model and prompt version (from `ai_outputs`) | Critic verdict | Redacted text | Pulled by / checked by / date | Decision | Reviewer comment |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |
| | | | | | | | | |
| | | | | | | | | |

### 4.2 Procedure for pulling and redacting examples

1. **Approval first.** Nothing is pulled without Guy's written approval for this round, naming the accounts and the
   number of examples. The approval is recorded in the G-05 Jira item.
2. **Only from people who agreed.** Examples come only from accounts whose owners agreed to this use: Guy's own account,
   testers named in the approval who agreed in writing, or people who accepted the training consent. No minor's account,
   no follower conversation, and no demo account.
3. **One admin pulls them.** One named admin pulls them through the admin area, or through a read-only query, never
   through a copy of the database. The query starts from the AI output audit log (`ai_outputs` table, added in the fisha/diabetic-api PR "AI output
   audit log", `steady_api/ai_audit.py`), which records each output's `kind`, `model`, `prompt_version`, `cited` ids
   and `checks` (dose filter, critic verdict), but never its text. It then reads the text by id from where it lives:
   `message_id` points at `messages` (mentor replies and openings), and `ref` names the row for the others
   (`agent_note:<id>` for morning and weekly notes, `insight_interpretation:<id>` for insight readings,
   `clinic_summary:<link>:<locale>:<day>` for clinic summary words, `meal_photo:<id>` for photo estimates). Pick
   examples across kinds, including ones where `checks` shows the critic or the code checks dropped lines (the dropped
   lines themselves are never kept, only the lines that were sent). The query returns the text and the `ai_outputs` row
   only; it does not join names, emails, phone numbers or device data. Note that clinic summary words are kept one day
   and agent notes for a limited time, so an example of those kinds has to be pulled soon after it was written.
4. **Redact before anyone else sees it.** In each text:
   - remove names (the person's, family, clinicians, the companion name if the person chose a personal one);
   - change dates and times to relative days ("day 3, morning");
   - round glucose values to the nearest 10 mg/dL, or replace them with a band ("below range", "about 150-200");
   - remove places, health fund and clinic names, schools and workplaces;
   - remove device serial numbers, account ids, phone numbers and emails;
   - remove free text the person wrote (their messages, meal names they typed, notes); keep only the AI's words, with a
     short neutral summary of what the person asked, such as "[asked about a low after a run]".
5. **Two-person check.** A second person reads every redacted example against the rules in step 4 before it is shared
   with the reviewer. Both names go in the "Pulled by / checked by" column.
6. **Private storage only.** The redacted examples are kept in one private location with access limited to the admin,
   the checker and the reviewer: not in this repository, not in Jira, not in email attachments or chat. This pack's
   table gets the redacted text only after the two-person check, and only in the reviewer's private copy.
7. **Deleted after the review.** The pulled raw text and the redacted copies are deleted when the review is filed.
   The Jira item says that they were deleted and when.
8. **Logged.** Each pull is logged: who pulled, when, which account ids (internal ids only), how many outputs, the
   approval it rests on, and the deletion date. The log holds no text.

---

## 5. Notes for Guy

Items that may look like an app-set clinical threshold or a wording that goes past the rules. They are listed, not
judged; the reviewer and Guy decide.

- **N-01 · RED_FLAG_TIR_DROP (T-01).** 10 points, marked in the code as a product rule pending clinical review
  (PM-278).
- **N-02 · 60 and 300 mg/dL (T-05, T-06).** Numbers Guy chose; a registered exception (PM-611, lawyer PM-612). The skill
  says any other use of these numbers fails.
- **N-03 · Fixed 70 mg/dL low panel in the app (T-36, W-08).** `apps/mobile/src/clinical/config.ts:9` opens the low
  panel for a manual entry under 70, not the person's own range. In `apps/mobile/src/features/companion/sheets/GlucoseSheet.tsx:93`
  the panel shows only with developer tools on. The config file itself says the value is not clinically reviewed.
- **N-04 · "At least 10 minutes before eating" (W-87).** `ins.f_timing_good_b` and `ins.p_timing_b` name a number of
  minutes for insulin timing and say "Keep it up". The skill names "a number of minutes for insulin timing" as an
  app-set threshold. `services/api/steady_api/routine.py:183-184` says the timing comparison with a minutes threshold
  was removed (16 Nov 2026), but `services/api/steady_api/routers/insights.py:105` and `:780` still list
  `timing_good`, and the app still maps these keys (`apps/mobile/src/features/overview/insights.ts:291-294`, `:328`,
  `:419`). Whether they can still be shown was not checked.
- **N-05 · Clinic summary signal rules (T-03, T-04).** The consensus targets come from a published source, but the
  automatic-mode <90% rule, the ≥5-point weekend rule, the dawn rule and the 10/60-minute insulin pairing are not
  traced to a source in the code.
- **N-06 · Allowed level bounds and "Urgent low" (T-11, W-26).** The person can only type levels inside 40-100 (urgent
  low), 50-150 (low) and 120-400 (high). Urgent low "never notifies" (`glucose_alerts.py:35`) but the settings string
  `gal.urgent_low` still exists.
- **N-07 · High or rising glucose rule (P-17).** The mentor may suggest a walk and water when readings are above range
  "or rising toward its top", and not when "very high", with no number. The skill calls this "the existing
  walk-and-water line".
- **N-08 · Look-back label.** `gal.on` says "Tell me after an hour outside my range", while `gal.on_b` and the code say
  a low notifies at once (PM-737).
- **N-09 · Insight lines that may read as a recommendation from glucose, or a judgement.** "A meal that works for you."
  (`ins.f_food_good_b`), "Whatever you do then is working." (`ins.f_range_good_b`), "Movement helps balance."
  (`ins.adv_move`; Hebrew "תנועה עוזרת לאיזון", and "איזון" is on the skill's quick-search list). The skill fails "eat X
  because it went better".
- **N-10 · Glucose wins vs "never praise a glucose value".** The app's small wins praise time in range ("Nice.",
  "Well done.", W-99) and the weekly email lists them. `services/api/steady_api/wins.py:7` says pushed wins are never
  about glucose, and the mentor prompt says praise never a reading or time in range (`prompt.py:84-85`, PM-301).
- **N-11 · Month progress wording (W-48).** "That's your effort showing. What do you think helped most?" links a
  better time in range to the person's effort; the critic's `claims_effect` rule is about the app, an insight or a
  habit causing a change.
- **N-12 · "I'm following along today" (W-59).** Could be read as monitoring; other texts say Stedio does not monitor.
- **N-13 · Weekly email has no "not a medical device" line.** Its footer says only where the numbers come from
  (`weekly_email.py:688`). The skill lists the notice for website footer, onboarding, Settings/FAQ and terms, not emails.
- **N-14 · Card "walk-after-meals" (W-111).** It says a walk after a meal goes together with a smaller rise, with study
  sources. The prompt forbids saying what an activity will or may do to *their* glucose (P-13); the card is general.
- **N-15 · Pump alert limits as the range (W-82).** With no target range set, insights use the pump's low and high alert
  limits from CareLink (`ins.basis_pump`). Whether that counts as "the person's own range" is a question for review.
- **N-16 · Example range "like 80–140" (W-96).** A number shown as an example target range in the app.
- **N-17 · Heat and insulin (W-112).** "Heat can make insulin act faster, so keep an eye on lows" is a health statement
  in a weather card with no source shown.
- **N-18 · Website says Stedio can write glucose and insulin to Apple Health / Health Connect.** `web.ww_h_b`
  (en.json:6315): "it saves your glucose, insulin and meals back there too". The skill marks writing glucose or insulin
  to the health store as at risk and needing Guy's decision.
- **N-19 · Knowledge cards not reviewed.** `REVIEWED = False` (`services/api/steady_api/ai/knowledge.py:15`, PM-550);
  the cards hold sick-day, hypo, high-sign, complication and driving guidance.
- **N-20 · Game pause shows the value (W-34).** Most notices avoid the value; this one shows it.

---

## 6. Open questions for Guy

1. Who reviews, and in which order? Suggested: an endocrinologist for sections 2.1-2.9, 2.14 and 3; a diabetes nurse
   for 2.2-2.7 and 2.11-2.13; a dietitian for 2.10.
2. Should the reviewer see the Hebrew first, the English first, or both side by side?
3. Real examples (section 4): which accounts may be used (your own, which named testers, training-consent accounts),
   and how many per kind?
4. Is the reviewer paid, under an NDA, and do they get read access to this repository or a PDF of this pack only?
5. N-04 (10-minute insulin timing strings): remove them now, or wait for the review?
6. N-03 (fixed 70 mg/dL low panel): keep it developer-only, move it to the person's own range, or remove it?
7. Should the weekly email carry the "not a medical device" line (N-13)?
8. N-18: is writing glucose and insulin to Apple Health / Health Connect on, and was it decided?
9. After review, does a reviewed wording get frozen (a change needs a new review), and who signs off a change?
