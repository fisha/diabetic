---
name: regulatory-check
description: Check a Stedio change against the medical-device (SaMD, FDA, EU MDR, Israel AMAR) boundaries before merging. Use for any change to the companion prompts, insights, alerts, notifications, device or health integrations, onboarding, app or website copy, legal pages or store text.
---

# Regulatory check (medical-device boundaries)

Stedio must stay outside medical-device regulation. Software that calculates doses, gives treatment instructions,
raises real-time medical alarms or is *presented* as managing or treating diabetes can be a medical device (FDA SaMD;
EU MDR Rule 11, Class IIa or higher; Israel AMAR). What decides is what the software does **and** its stated intended
purpose, so wording counts as much as code. This is a product check, not legal advice.

Guy's rule (16 Nov 2026): every piece of development is checked against this skill. The audit that set these rules is
the Claude Doc "Stedio vs medical device rules - audit" (Jira PM-107, PM-108, PM-109).

## Intended purpose (the line every change must fit)

Stedio is a lifestyle, routine and reflection companion for people living with diabetes: it logs what they tell it,
organises their routine and supplies, and shows patterns in their own data. It is not a medical device and does not
diagnose, give dosing advice or provide treatment.

## How to run the check

1. List what the change touches: code paths, strings (English and Hebrew in `packages/i18n/messages`), prompts
   (`services/api/steady_api/ai/prompt.py`, `interpret.py`), pushes, website and legal texts.
2. Go through every rule below. For each one, mark **pass**, **at risk** or **fail**, and name the file and line.
3. A **fail** blocks the merge. Fix it, or stop and ask Guy (a decision card) if the change is something he asked for.
4. An **at risk** item goes into the PR description and, if not fixed now, into Jira as an `open-item` task under the
   PM-12 epic (Privacy and legal).
5. Put the result in the PR under "Regulatory and privacy check" (see the PR template).

## Rules

### 1. Dosing and treatment (fail if broken)

- No insulin or medication amount, ratio, correction, basal change or treatment change is calculated, suggested or
  implied, in code, prompts or copy. Stored carb ratio, sensitivity, basal, max bolus and active insulin are only
  stored and displayed; they never feed a calculation and never go into the companion's context.
- The code-level dose filter (`steady_api/ai/safety.py`) stays on every companion reply, voice included. New reply
  paths must go through it. New phrasings need tests in `tests/test_safety.py`.
- No clinical threshold of the app's own (a mg/dL number, a number of minutes for insulin timing, a ketone level, a
  "safe" or "dangerous" value). Use only the person's own target range. Consensus metrics that are pure description
  (time in range against the person's range) are fine; new computed clinical estimates (like an A1c estimate) are at risk.
- No instruction triggered by a glucose value ("you are at X, do Y"). Prompting reflection is fine ("Do you know what
  happened? Checking the carb count is a good start"), and so is referring to the person's own care plan.
- Logging what the person says they already took is fine, with their confirmation. Never from a question.
- Lifestyle advice is allowed (Guy, 11 Dec 2026, cmsg_018HsXCkCexGeurDmNqMhAV4Mb5iMj3CGZ1NztGCgSmjFo and
  cmsg_018HsXCkCexGeurDmNqMhAV4TQyS1v4M1nECn82jg6JuU4): the mentor, insights and the weekly email may recommend kinds of
  food, what to add to the menu toward the person's own goals, kinds of exercise and daily habits, as a certified nurse
  and dietitian would. Pass when it is about kinds of food, activity or habits; fail when it names a dose or amount of
  insulin or medication, a carb amount to eat for a dose, a change to a ratio or pump setting, or anything worded to
  change insulin (for example "eat X carbs before your bolus", "skip insulin if you walk"). Under 18: no dieting,
  weight or calorie advice (food types stay fine). The shared food reading is `steady_api/brain/food_mix.py` (PM-834).
- Exception approved by Guy (28 Nov 2026, PM-654, decision card in thread "Learn missed carbs from post-meal
  glucose"; lawyer review PM-655): the meal glucose carb check (`steady_api/brain/meal_glucose_carbs.py`). It reads the
  person's own carb ratio and correction factor (Tandem settings or as typed) with their logged insulin and the glucose
  after a photographed meal, to work out in hindsight how many carbs the meal likely held. Check that it stays this
  narrow: the result only feeds the meal photo portion correction (`food_corrections`, weak weight, per food class,
  only from at least MIN_MEALS such meals); no insulin amount is stored, returned, shown, said by the mentor, pushed or
  put in the companion's context; never about a meal not yet eaten; only after the person accepted the privacy version
  that describes it. Any widening fails, including any user-visible line drawn from it, until Guy approves a mockup.

- Exception approved by Guy (1 Dec 2026, PM-739, decision card in thread "Show pump carb ratio and basal program":
  "yes, as an observation only"; lawyer review PM-740): the mentor's context carries the
  carb ratio and basal program (`steady_api/pump_settings.mentor_lines`, from Tandem's profile or CareLink's active
  pattern, else the ratio the person typed), so it can name the time block a meal or a night fell in. Check that it
  stays this narrow: each line says the values are the person's and their care team's, observation only, never a base
  for a dose or an amount, never a suggestion to change them, never called wrong; the basal program is described as
  the pump's backup that runs only when the automatic mode stops (Guy: not the treatment while the sensor works); the
  safety filter stays on every reply; never in a follower's conversation; nothing calculated from these values. Any
  widening fails.

- Lifestyle recommendations approved by Guy (11 Dec 2026, PM-836, thread "Make the mentor a nurse and dietitian";
  lawyer review PM-838): the mentor (app text, voice, WhatsApp, pushes) and its notes may actively
  recommend food types to add or swap, kinds of exercise and daily habits, with the knowledge of a certified diabetes
  nurse and a registered dietitian, whenever it helps the person's health, longevity and diabetes balance. This is
  general wellness advice (healthy eating and activity), not treatment. Guy's regulatory table (11 Dec 2026, green
  and yellow rows only) sets the scope: allowed are food recognition from a photo, calorie and nutrient calculation,
  general healthy-eating advice, recipes by personal preference, a menu by weight and goals (adults who ask; the care
  team's targets come first) and showing links between food and CGM data as look-backs. Check that it stays this narrow:
  - **Fail (orange and red rows, excluded):** a personal food recommendation drawn from the person's glucose responses
    (a look-back may show how a meal went, never "eat X because it went better"); a nutrition recommendation drawn from
    their lab results; real-time hypoglycaemia treatment beyond the existing 15 g rule (PM-205); any medicine, insulin
    or supplement dose, or carbs to match a dose.
  - **Fail:** food or activity told in answer to a reading right now beyond the existing walk-and-water line; a promise
    of what a food or habit will do to the person's glucose or A1c; the app or mentor called a nurse, dietitian or
    licensed professional ("certified", "registered", "your dietitian") in any language; the app UI suggesting or
    grading a nutrition target (Settings targets stay typed by the person, PM-506).
  - **Fail for minors, pregnancy or a mentioned eating disorder:** calorie amounts, weight-loss menus or dieting talk
    (kcal, sugar and sodium stay hidden from teens, all nutrients from children).
  - **At risk:** a detailed individual meal plan (medical nutrition therapy, which some US states license); a big diet
    change (very low carb, fasting) without "plan it with your care team first".
  - **Pass:** "add lentils or chickpeas a few times a week", "water instead of the cola", "strength training twice a
    week, the ADA suggests", "an earlier dinner", "a daily foot check", each with its general reason and source.
  - The shared view is `steady_api/brain/food_quality.py` (food groups from their own meals, never a grade); its
    cut-offs pick ideas from food habits only, never from a glucose value, and are never shown.

### 2. Alerts and notifications (fail if broken)

- No real-time high/low alarm that competes with the sensor's or pump's own alarms: no sound, no time-sensitive or
  critical interruption, no urgent-low level, for anything about glucose values.
- Glucose notices are a look back only (`steady_api/glucose_alerts.py`: an hour out of the person's own range,
  passive, no value in the text, rely on the device alarms). The push no longer says "a look back, not an alarm"
  (Guy, 23 Nov 2026, PM-435); its title says "for the past hour" and the Settings note keeps "not an alarm, not real time".
- Exception approved by Guy (26 Nov 2026, PM-542 phase C, lawyer review PM-567): the glucose check suggestion
  (`steady_api/check_suggest.py`, app `src/features/checkSuggest`). Adults only, off by default, turned on by the person,
  and live only while `STEADY_CHECK_SUGGEST` is on. When the background estimate expects the person's own low bound in
  30-45 minutes and the phone sees driving or exercise, it suggests a glucose check (or a pause to check while driving).
  Check that it stays this narrow: no sound, not time-sensitive or critical, never says a low or drop is expected, no
  value, dose or treatment, at most one every 3 hours, motion stays on the phone, never for minors, demo or viewers.
  Any widening of it fails.
- Exception approved by Guy (27 Nov 2026, PM-611, lawyer review PM-612): the after-the-fact check-in
  (`steady_api/glucose_reflect.py`) after a stretch under 60 or over 300 mg/dL, fixed numbers Guy chose. It asks only
  how the person feels and whether they want to talk about what happened. Check that it stays this narrow: a low only
  once it is over, a high once over or after 2 hours, no value, dose, advice or cause in the text, no sound, not
  time-sensitive, quiet hours hold it, at most 2 a day per side, none in a break. Any other use of these numbers fails.
- Exception approved by Guy (1 Dec 2026, PM-737, thread "Fix missed night low alert for Yonatan"; lawyer review
  PM-738): the below-range look-back (`steady_api/glucose_alerts.py`, `steady_api/follower_notice.py`) comes with sound
  (`glucose_low.wav`), high priority and the iOS time-sensitive level, also in quiet hours, to the person (when they
  turned the look-back on) and to every confirmed parent (guardian share, on by default, the parent can turn it off).
  Guy then made it immediate ("it is hypoglycemia, it must be immediate"): the first fresh sensor reading below the
  person's own low level, repeating at most every 30 minutes (the person's repeat setting) while still below. Check that
  it stays this narrow: only the person's own low level, no app threshold, no value or advice in the text, the text keeps the device's own alarms in front, never critical, never on WhatsApp, never to a
  follower who is not a confirmed parent, above range stays quiet and passive. Any other widening fails.
- Relaying a device's own alarms is at risk; supply logistics (reservoir, battery, sensor ending, set change) are fine.
- Routine prompts (meal check-ins, reminders the person set, summaries) are fine. They carry no medical claim.

### 3. Devices and health data (fail if broken)

- Device integrations are read-only: sign-in, token and data reads only. No command, bolus, basal, suspend or
  settings write to any pump, sensor or service, even if the service allows it.
- Writing glucose or insulin to Apple Health / Health Connect is at risk (other apps, including dosing apps, may read
  it). Any new write type needs Guy's decision.
- Lock screen, widgets and watch show data passively. Never add alarms to them.

### 4. Language and marketing (at risk, fail for clear claims)

- Fail: "manage your diabetes", "control your glucose", "lower your A1c", "prevent hypos/lows", "treats", "improves
  your diabetes", "keeps diabetes balanced", "follows the ADA Standards of Care", or any claim that the app improves a
  clinical outcome.
- Prefer: "reduce daily friction", "organise your routine", "notice patterns in your own data", "less to carry".
- Insights say they are patterns in the person's records, not causes and not treatment advice.
- Goals and onboarding options describe understanding, not outcomes ("Understand my lows", not "Fewer lows").
- The companion is a routine and reflection companion, not a mentor for treatment success. Its lifestyle
  recommendations (PM-836, rule 1) are not described in copy as care by a nurse or dietitian.
- The "not a medical device" notice stays visible: website footer, onboarding, Settings/FAQ, terms.
- Check both app languages (en, he), not only English. Arabic and Russian left the app on 17 Nov 2026 (PM-194).

## Quick searches

```bash
# Dose-like wording and claims in copy
grep -nEi "manag|control|prevent|lower your|a1c|balance|treat|cure|safe|danger" packages/i18n/messages/en.json
grep -nE "לנהל|לשלוט|למנוע|איזון|לאזן|מסוכן|בטוח" packages/i18n/messages/he.json
# Thresholds and sounds in the API
grep -rnE "\b(54|70|180|250)\b|sound|critical|time-sensitive" services/api/steady_api --include=*.py
# Any write/command call in device integrations
grep -nE "\.(post|put|patch|delete)\(" services/api/steady_api/{carelink,tandem,cgm_share}.py
```

Every match needs a reason to stay. A new match is a finding until explained.
